; Gỡ cài đặt: xoá mục "Khởi động cùng Windows" mà app.setLoginItemSettings đã ghi
; (tên giá trị mặc định = AppUserModelId), để không còn lối tắt khởi động trỏ tới file đã bị xoá.
!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.deskpet.app"
!macroend
