; electron-builder removes the ProgID and OpenWithProgids but leaves
; the default value of .gmadv pointing at the deleted application.
!macro customUnInstall
  Push $0
  ReadRegStr $0 SHCTX "Software\Classes\.gmadv" ""
  StrCmp $0 "Game Master Adventure" 0 +2
    DeleteRegValue SHCTX "Software\Classes\.gmadv" ""
  Pop $0
!macroend
