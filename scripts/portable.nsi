; Run directly in a writable folder. All application files and the existing
; portable GMSData profile stay together, including after moving the folder.
Unicode true
RequestExecutionLevel user
ManifestDPIAware true
CRCCheck force
SetCompressor /SOLID lzma
SetCompressorDictSize 16

!include "LogicLib.nsh"
!include "x64.nsh"
!define VERSION "26.2.0"
!define APP "GMS-Unified.exe"
!define READY ".ready-38b7475"
Name "GMS Portable"
Caption "GMS · Ширма мастера"
BrandingText "GMS Portable ${VERSION}"
Icon "${NSISDIR}\Contrib\Graphics\Icons\box-install.ico"
OutFile "..\artifacts\GMS-Portable.exe"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "GMS Portable"
VIAddVersionKey "FileDescription" "GMS · Ширма мастера"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "GMS contributors"
Page instfiles
LoadLanguageFile "${NSISDIR}\Contrib\Language files\Russian.nlf"
SubCaption 3 " "
ShowInstDetails nevershow
InstProgressFlags smooth
AutoCloseWindow true

Var Prepared

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Для GMS нужна 64-разрядная версия Windows."
    Abort
  ${EndIf}
  StrCpy $INSTDIR "$EXEDIR\GMS-${VERSION}"
  IfFileExists "$INSTDIR\${READY}" 0 first
  IfFileExists "$INSTDIR\${APP}" 0 first
  IfFileExists "$INSTDIR\resources\app\master.js" 0 first
  ; Complete through the normal section. Quitting during initialization
  ; reports a cancelled run to Windows even when the child has launched.
  StrCpy $Prepared "yes"
  SetSilent silent
  first:
FunctionEnd

Function Launch
  ClearErrors
  Exec '"$INSTDIR\${APP}"'
  IfErrors 0 done
  MessageBox MB_ICONSTOP "Не удалось открыть GMS. Проверьте права на папку и наличие файла $INSTDIR\${APP}."
  SetErrorLevel 1
  done:
FunctionEnd

Section
  SetDetailsPrint textonly
  DetailPrint "Подготовка к первому запуску…"
  SetDetailsPrint none
  ClearErrors
  SetOutPath "$INSTDIR"
  IfErrors failed
  StrCmp $Prepared "yes" launchApp
  ; Never include an existing project, even after running the portable smoke test.
  File /r /x GMSData "..\dist\portable\*"
  IfErrors failed
  FileOpen $0 "$INSTDIR\${READY}" w
  IfErrors failed
  FileClose $0
  launchApp:
  Call Launch
  Goto done
  failed:
  MessageBox MB_ICONSTOP "Выберите папку с правом записи и 400 МБ свободного места. Скопируйте туда GMS-Portable.exe и запустите его снова."
  Abort
  done:
SectionEnd
