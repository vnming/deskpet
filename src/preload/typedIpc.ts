// Helper IPC có kiểu, dùng chung cho các preload (được bundle riêng vào từng preload).
import { ipcRenderer, type IpcRendererEvent } from 'electron'
import type { EventChannel, EventMap, InvokeChannel, InvokeMap, SendChannel, SendMap } from '../shared/ipc'
import type { Unsubscribe } from '../shared/api'

export function invoke<C extends InvokeChannel>(
  channel: C,
  ...args: InvokeMap[C]['req'] extends void ? [] : [InvokeMap[C]['req']]
): Promise<InvokeMap[C]['res']> {
  return ipcRenderer.invoke(channel, ...args) as Promise<InvokeMap[C]['res']>
}

export function send<C extends SendChannel>(channel: C, payload: SendMap[C]): void {
  ipcRenderer.send(channel, payload)
}

export function subscribe<C extends EventChannel>(channel: C, cb: (payload: EventMap[C]) => void): Unsubscribe {
  // Không đưa object `event` ra renderer (chứa tham chiếu tới ipcRenderer).
  const listener = (_event: IpcRendererEvent, payload: EventMap[C]): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}
