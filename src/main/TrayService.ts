// Icon khay hệ thống + menu nhanh.
import { Menu, Tray, nativeImage, type MenuItemConstructorOptions } from 'electron'
import type { AppConfig } from '../shared/types'

export interface TrayActions {
  setPetVisible(visible: boolean): void
  setActiveCharacter(id: string): void
  setAutoStart(enabled: boolean): void
  openSettings(): void
  quit(): void
}

export class TrayService {
  private tray: Tray | null = null

  constructor(
    private readonly iconPath: string,
    private readonly actions: TrayActions,
    private readonly autoStartSupported: boolean
  ) {}

  create(config: AppConfig): void {
    if (this.tray) return
    const icon = nativeImage.createFromPath(this.iconPath).resize({ width: 16, height: 16 })
    this.tray = new Tray(icon)
    this.tray.setToolTip('DeskPet')
    this.tray.on('double-click', () => this.actions.openSettings())
    this.tray.on('click', () => this.actions.openSettings())
    this.refresh(config)
  }

  refresh(config: AppConfig): void {
    if (!this.tray) return
    const { settings } = config

    const characterItems: MenuItemConstructorOptions[] = config.characters.map((c) => ({
      label: c.name,
      type: 'radio',
      checked: c.id === config.activeCharacterId,
      click: () => this.actions.setActiveCharacter(c.id)
    }))

    const template: MenuItemConstructorOptions[] = [
      {
        label: settings.petVisible ? 'Ẩn nhân vật' : 'Hiện nhân vật',
        click: () => this.actions.setPetVisible(!settings.petVisible)
      },
      {
        label: 'Nhân vật',
        enabled: characterItems.length > 0,
        submenu: characterItems.length > 0 ? characterItems : [{ label: '(chưa có)', enabled: false }]
      },
      { type: 'separator' },
      { label: 'Cài đặt…', click: () => this.actions.openSettings() },
      {
        label: this.autoStartSupported ? 'Khởi động cùng Windows' : 'Khởi động cùng Windows (bản dev: không đăng ký)',
        type: 'checkbox',
        checked: settings.autoStart,
        click: (item) => this.actions.setAutoStart(item.checked)
      },
      { type: 'separator' },
      { label: 'Thoát', click: () => this.actions.quit() }
    ]
    this.tray.setContextMenu(Menu.buildFromTemplate(template))
  }

  destroy(): void {
    this.tray?.destroy()
    this.tray = null
  }
}
