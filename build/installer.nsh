; Phần tuỳ biến bộ cài / trình gỡ NSIS của DeskPet (electron-builder chèn file này vào đầu script).
; File phải là UTF-8 có BOM để NSIS đọc đúng chữ tiếng Việt trên trang của trình gỡ.

!ifdef BUILD_UNINSTALLER
  !include LogicLib.nsh
  !include nsDialogs.nsh
  !include FileFunc.nsh

  ; Lựa chọn trên trang "Dữ liệu của DeskPet" (rỗng = không chọn, kể cả khi gỡ im lặng / gỡ để cập nhật).
  Var DeskPetCharacters
  Var DeskPetReminders
  Var DeskPetSettings
  Var DeskPetCache
  Var DeskPetCbCharacters
  Var DeskPetCbReminders
  Var DeskPetCbSettings
  Var DeskPetCbCache
!endif

; Thêm trang chọn dữ liệu cần xoá ngay sau trang chào của trình gỡ.
!macro customUnWelcomePage
  !insertmacro MUI_UNPAGE_WELCOME
  UninstPage custom un.DeskPetDataPage un.DeskPetDataPageLeave

  Function un.DeskPetDataPage
    ; Mở từ nút "Gỡ cài đặt" trong app: người dùng đã chọn ở đó rồi, bỏ qua trang này.
    ${GetParameters} $R0
    ClearErrors
    ${GetOptions} $R0 "--from-app" $R1
    ${IfNot} ${Errors}
      Abort
    ${EndIf}

    !insertmacro MUI_HEADER_TEXT "Dữ liệu của DeskPet" "Chọn dữ liệu muốn xoá cùng lúc gỡ cài đặt."
    nsDialogs::Create 1018
    Pop $R2
    ${If} $R2 == error
      Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0 100% 20u "Mặc định mọi dữ liệu được giữ lại, cài lại sẽ dùng tiếp. Chọn cả 4 mục sẽ xoá sạch thư mục $APPDATA\DeskPet."
    Pop $R2

    ${NSD_CreateCheckbox} 0 24u 100% 11u "Nhân vật đã import"
    Pop $DeskPetCbCharacters
    ${NSD_SetState} $DeskPetCbCharacters $DeskPetCharacters
    ${NSD_CreateLabel} 12u 35u 94% 10u "Ảnh nhân vật cùng lời thoại, kích thước, điểm neo của từng nhân vật."
    Pop $R2

    ${NSD_CreateCheckbox} 0 50u 100% 11u "Lịch nhắc việc"
    Pop $DeskPetCbReminders
    ${NSD_SetState} $DeskPetCbReminders $DeskPetReminders
    ${NSD_CreateLabel} 12u 61u 94% 10u "Toàn bộ lời nhắc đã tạo."
    Pop $R2

    ${NSD_CreateCheckbox} 0 76u 100% 11u "Cài đặt"
    Pop $DeskPetCbSettings
    ${NSD_SetState} $DeskPetCbSettings $DeskPetSettings
    ${NSD_CreateLabel} 12u 87u 94% 10u "Hành vi, giao diện, bong bóng thoại, pomodoro: đưa về mặc định."
    Pop $R2

    ${NSD_CreateCheckbox} 0 102u 100% 11u "Bộ nhớ đệm"
    Pop $DeskPetCbCache
    ${NSD_SetState} $DeskPetCbCache $DeskPetCache
    ${NSD_CreateLabel} 12u 113u 94% 10u "Dữ liệu tạm của app (cache, tuỳ chọn hiển thị nhỏ)."
    Pop $R2

    nsDialogs::Show
  FunctionEnd

  Function un.DeskPetDataPageLeave
    ${NSD_GetState} $DeskPetCbCharacters $DeskPetCharacters
    ${NSD_GetState} $DeskPetCbReminders $DeskPetReminders
    ${NSD_GetState} $DeskPetCbSettings $DeskPetSettings
    ${NSD_GetState} $DeskPetCbCache $DeskPetCache
  FunctionEnd
!macroend

; Chạy trong lúc gỡ, trước khi xoá file chương trình (DeskPet.exe vẫn còn để dọn dữ liệu đã chọn).
!macro customUnInstall
  ; Xoá mục "Khởi động cùng Windows" mà app.setLoginItemSettings đã ghi
  ; (tên giá trị mặc định = AppUserModelId), để không còn lối tắt khởi động trỏ tới file đã bị xoá.
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.deskpet.app"

  ${ifNot} ${isUpdated}
    StrCpy $R5 ""
    ${if} $DeskPetCharacters == ${BST_CHECKED}
      StrCpy $R5 "$R5characters,"
    ${endif}
    ${if} $DeskPetReminders == ${BST_CHECKED}
      StrCpy $R5 "$R5reminders,"
    ${endif}
    ${if} $DeskPetSettings == ${BST_CHECKED}
      StrCpy $R5 "$R5settings,"
    ${endif}
    ${if} $DeskPetCache == ${BST_CHECKED}
      StrCpy $R5 "$R5cache,"
    ${endif}

    ${if} $R5 == "characters,reminders,settings,cache,"
      DetailPrint "Xoá toàn bộ dữ liệu của DeskPet"
      RMDir /r "$APPDATA\${APP_FILENAME}"
      !ifdef APP_PACKAGE_NAME
        RMDir /r "$APPDATA\${APP_PACKAGE_NAME}"
      !endif
    ${elseif} $R5 != ""
      DetailPrint "Xoá dữ liệu đã chọn: $R5"
      ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --deskpet-cleanup=$R5'
    ${endif}
  ${endif}
!macroend
