// Chỉ hiện khi chạy dev: mọi component UI ở cả hai chế độ sáng/tối để xem và chỉnh token nhanh.
import { Bell, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { THEME_ACCENTS } from '../../../shared/constants'
import type { ThemeAccent } from '../../../shared/types'
import { Page } from '../components/layout/Page'
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Modal,
  Select,
  Slider,
  Switch,
  Tabs,
  Tag,
  TextArea,
  TextInput,
  Toast,
  useToast,
  type TabItem
} from '../components/ui'
import { ACCENT_LABELS } from '../theme/labels'
import styles from './PlaygroundPage.module.css'

const DEMO_TABS: TabItem<'a' | 'b' | 'c'>[] = [
  { id: 'a', label: 'Nhân vật' },
  { id: 'b', label: 'Lời thoại' },
  { id: 'c', label: 'Nhắc việc' }
]

function Specimen({ mode, accent }: { mode: 'light' | 'dark'; accent: ThemeAccent }): React.JSX.Element {
  const toast = useToast()
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a')
  const [on, setOn] = useState(true)
  const [size, setSize] = useState(100)
  const [modal, setModal] = useState(false)
  const [confirm, setConfirm] = useState(false)

  return (
    <div data-theme={mode} data-accent={accent} className={styles.specimen}>
      <h3>{mode === 'light' ? 'Sáng' : 'Tối'}</h3>

      <div className={styles.row}>
        <Button variant="primary" icon={<Plus size={18} />}>Chính</Button>
        <Button>Phụ</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger" icon={<Trash2 size={18} />}>Xoá</Button>
        <Button disabled>Vô hiệu</Button>
        <Button pressed>Đang bật</Button>
        <Button size="sm">Nhỏ</Button>
        <IconButton label="Nhắc việc" icon={<Bell size={18} />} />
      </div>

      <div className={styles.row}>
        <Tag>Trung tính</Tag>
        <Tag tone="primary">Chính</Tag>
        <Tag tone="success">Thành công</Tag>
        <Tag tone="warning">Cảnh báo</Tag>
        <Tag tone="danger">Lỗi</Tag>
        <Tag tone="info">Thông tin</Tag>
      </div>

      <Tabs<'a' | 'b' | 'c'> items={DEMO_TABS} value={tab} onChange={setTab} label={`Tab mẫu ${mode}`} idPrefix={`pg-${mode}`} />

      <Card title="Thẻ mẫu" description="Mô tả ngắn của thẻ." icon={<Bell size={20} />} actions={<Tag tone="primary">Mới</Tag>}>
        <TextInput label="Tên nhân vật" defaultValue="Mèo Cam" hint="Tối đa 60 ký tự." />
        <TextInput label="Có lỗi" defaultValue="" error="Không được để trống." />
        <TextArea label="Lời thoại" defaultValue="Ơ, gì thế? Mình nói được tiếng Việt có dấu: ắ ằ ẳ ẵ ặ, ơ ư đ." rows={3} />
        <Select label="Ngủ khi rảnh" defaultValue="5">
          <option value="0">Không bao giờ</option>
          <option value="5">Sau 5 phút</option>
          <option value="10">Sau 10 phút</option>
        </Select>
        <Slider label="Kích thước" value={size} min={10} max={300} step={5} unit="%" showNumberInput onChange={setSize} />
        <Switch checked={on} onChange={setOn} label="Công tắc" description="Mô tả của công tắc." />
        <Switch checked={false} onChange={() => undefined} label="Công tắc vô hiệu" disabled />
      </Card>

      <div className={styles.row}>
        <Toast tone="info" message="Thông tin" />
        <Toast tone="success" message="Đã lưu" />
        <Toast tone="warning" message="Cẩn thận nhé" />
        <Toast tone="danger" message="Có lỗi xảy ra" onClose={() => undefined} />
      </div>

      <EmptyState title="Chưa có lịch nhắc" description="Thêm lịch đầu tiên để nhân vật nhắc bạn đúng giờ." action={<Button variant="primary">Thêm lịch</Button>} />

      <div className={styles.row}>
        <Button onClick={() => setModal(true)}>Mở Modal</Button>
        <Button onClick={() => setConfirm(true)}>Mở xác nhận</Button>
        <Button onClick={() => toast.show(`Toast nổi (${mode})`, 'success')}>Hiện toast</Button>
      </div>
      <Modal open={modal} title="Hộp thoại mẫu" onClose={() => setModal(false)} actions={<Button variant="primary" onClick={() => setModal(false)}>Xong</Button>}>
        <p>Nội dung hộp thoại. Nhấn Esc hoặc bấm nền để đóng.</p>
      </Modal>
      <ConfirmDialog open={confirm} title="Xoá nhân vật?" message="Ảnh đã import cũng sẽ bị xoá." confirmLabel="Xoá" tone="danger" onConfirm={() => setConfirm(false)} onCancel={() => setConfirm(false)} />
    </div>
  )
}

export function PlaygroundPage(): React.JSX.Element {
  const [accent, setAccent] = useState<ThemeAccent>('pink')
  return (
    <Page title="Playground" description="Chỉ có ở bản dev. Mọi component ở cả hai chế độ để chỉnh token nhanh.">
      <Select label="Màu chủ đạo của mẫu" value={accent} onChange={(e) => setAccent(e.currentTarget.value as ThemeAccent)}>
        {THEME_ACCENTS.map((a) => (
          <option key={a} value={a}>
            {ACCENT_LABELS[a]}
          </option>
        ))}
      </Select>
      <div className={styles.columns}>
        <Specimen mode="light" accent={accent} />
        <Specimen mode="dark" accent={accent} />
      </div>
    </Page>
  )
}
