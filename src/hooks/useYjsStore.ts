import { useEffect, useState } from 'react'
import {
	InstancePresenceRecordType,
	TLAnyShapeUtilConstructor,
	TLInstancePresence,
	TLRecord,
	TLStoreWithStatus,
	computed,
	createPresenceStateDerivation,
	createTLStore,
	defaultShapeUtils,
	defaultUserPreferences,
	getUserPreferences,
	react,
	transact,
} from 'tldraw'
import { WebsocketProvider } from 'y-websocket'
import * as Y from 'yjs'

export function useYjsStore({
	roomId = 'example',
	hostUrl = typeof window !== 'undefined' ? window.location.origin : 'ws://localhost:3000',
	shapeUtils = [],
}: {
	roomId?: string
	hostUrl?: string
	shapeUtils?: TLAnyShapeUtilConstructor[]
}) {
	const [store] = useState(() => {
		const store = createTLStore({
			shapeUtils: [...defaultShapeUtils, ...shapeUtils],
		})
		return store
	})

	const [storeWithStatus, setStoreWithStatus] = useState<TLStoreWithStatus>({
		status: 'loading',
	})

	useEffect(() => {
		setStoreWithStatus({ status: 'loading' })

		const yDoc = new Y.Doc({ gc: true })
		const yMap = yDoc.getMap<TLRecord>(`tl_${roomId}`)
		const yUndoManager = new Y.UndoManager(yMap)

		// Convert HTTP URL to WS URL
		const wsUrl = hostUrl.replace(/^http/, 'ws')
		const room = new WebsocketProvider(wsUrl, roomId, yDoc, { connect: true })

		room.on('status', ({ status }: { status: string }) => {
			if (status === 'connected') {
				setStoreWithStatus({
					store,
					status: 'synced-remote',
					connectionStatus: 'online',
				})
			} else if (status === 'disconnected') {
				setStoreWithStatus({
					store,
					status: 'synced-remote',
					connectionStatus: 'offline',
				})
			}
		})

		const unsubs: (() => void)[] = []

		function handleSync() {
			// 1. Connect store to yjs
			unsubs.push(
				store.listen(
					function syncStoreChangesToYjsDoc({ changes }) {
						yDoc.transact(() => {
							Object.values(changes.added).forEach((record) => {
								yMap.set(record.id, record)
							})

							Object.values(changes.updated).forEach(([_, record]) => {
								yMap.set(record.id, record)
							})

							Object.values(changes.removed).forEach((record) => {
								yMap.delete(record.id)
							})
						})
					},
					{ source: 'user', scope: 'document' }
				)
			)

			// 2. Connect yjs to store
			yMap.observe((event) => {
				store.mergeRemoteChanges(() => {
					event.changes.keys.forEach((change, key) => {
						if (change.action === 'add' || change.action === 'update') {
							const record = yMap.get(key)
							if (record) store.put([record])
						} else if (change.action === 'delete') {
							store.remove([key as any])
						}
					})
				})
			})

			// 3. Setup presence
			const yClientId = room.awareness.clientID.toString()
			setUserPreferences({ id: yClientId })

			const userPreferences = computed<{
				id: string
				color: string
				name: string
			}>('userPreferences', () => {
				const user = getUserPreferences()
				return {
					id: user.id,
					color: user.color ?? defaultUserPreferences.color,
					name: user.name ?? defaultUserPreferences.name,
				}
			})

			const presenceId = InstancePresenceRecordType.createId(yClientId)
			const presenceDerivation = createPresenceStateDerivation(
				userPreferences,
				presenceId
			)(store)

			room.awareness.setLocalStateField('presence', presenceDerivation.get())

			unsubs.push(
				react('when presence changes', () => {
					const presence = presenceDerivation.get()
					requestAnimationFrame(() => {
						room.awareness.setLocalStateField('presence', presence)
					})
				})
			)

			const handleAwarenessChange = () => {
				const states = room.awareness.getStates() as Map<
					number,
					{ presence: TLInstancePresence }
				>

				const toRemove: TLInstancePresence['id'][] = []
				const toPut: TLInstancePresence[] = []

				for (const clientId of states.keys()) {
					const state = states.get(clientId)
					if (!state?.presence && clientId.toString() !== yClientId) {
						toRemove.push(InstancePresenceRecordType.createId(clientId.toString()))
					} else if (state?.presence) {
						toPut.push(state.presence)
					}
				}

				store.mergeRemoteChanges(() => {
					if (toRemove.length) store.remove(toRemove)
					if (toPut.length) store.put(toPut)
				})
			}

			room.awareness.on('change', handleAwarenessChange)
			unsubs.push(() => room.awareness.off('change', handleAwarenessChange))
		}

		let hasSynced = false
		room.on('sync', (isSynced: boolean) => {
			if (hasSynced || !isSynced) return
			hasSynced = true
			handleSync()
		})

		return () => {
			unsubs.forEach((fn) => fn())
			unsubs.length = 0
			room.destroy()
			yDoc.destroy()
		}
	}, [roomId, hostUrl, store])

	return storeWithStatus
}

function setUserPreferences(user: { id: string }) {
	if (typeof window !== 'undefined') {
		window.localStorage.setItem('tldraw_user_preferences', JSON.stringify(user))
	}
}
