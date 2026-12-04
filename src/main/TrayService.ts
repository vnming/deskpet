// Icon khay hệ thống + menu nhanh.
import { Menu, Tray, app, nativeImage, type MenuItemConstructorOptions } from 'electron'
import type { AppConfig } from '../shared/types'
import { versionLabel } from '../shared/version'
import { characterSwitchItems, doNotDisturbItem, pomodoroItem, wanderItem, type AppActions } from './menus'

export class TrayService {
  private tray: Tray | null = null

  constructor(
    private readonly iconPath: string,
    private readonly actions: AppActions,
    private readonly autoStartSupported: boolean
  ) {}

  create(config: AppConfig): void {
    if (this.tray) return
    const icon = nativeImage.createFromPath(this.iconPath).resize({ width: 16, height: 16 })
    this.tray = new Tray(icon)
    this.tray.setToolTip(`DeskPet ${versionLabel(app.getVersion())}`)
    this.tray.on('click', () => this.actions.openSettings())
    this.refresh(config)
  }

  refresh(config: AppConfig): void {
    if (!this.tray) return
    const { settings } = config
    const template: MenuItemConstructorOptions[] = [
      {
        label: settings.petVisible ? 'Ẩn tất cả nhân vật' : 'Hiện nhân vật',
        click: () => this.actions.applySettings({ petVisible: !settings.petVisible })
      },
      { label: 'Nhân vật hiện trên màn hình', submenu: characterSwitchItems(config, this.actions) },
      wanderItem(settings, this.actions),
      pomodoroItem(this.actions),
      doNotDisturbItem(settings, this.actions),
      { type: 'separator' },
      { label: 'Cài đặt…', click: () => this.actions.openSettings() },
      {
        label: this.autoStartSupported ? 'Khởi động cùng Windows' : 'Khởi động cùng Windows (bản dev: không đăng ký)',
        type: 'checkbox',
        checked: settings.autoStart,
        click: (item) => this.actions.applySettings({ autoStart: item.checked })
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
