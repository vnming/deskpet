// Preload cho cửa sổ nhân vật: chỉ expose những gì cửa sổ pet cần.
import { contextBridge } from 'electron'
import type { PetApi } from '../shared/api'
import { IPC } from '../shared/ipc'
import { invoke, send, subscribe } from './typedIpc'

const api: PetApi = {
  getView: () => invoke(IPC.petGetView),
  setIgnoreMouse: (ignore) => send(IPC.petSetIgnoreMouse, { ignore }),
  sendInput: (input) => send(IPC.petInput, input),
  onViewChanged: (cb) => subscribe(IPC.petViewChanged, cb),
  onEffect: (cb) => subscribe(IPC.petEffect, cb)
}

contextBridge.exposeInMainWorld('petApi', api)
