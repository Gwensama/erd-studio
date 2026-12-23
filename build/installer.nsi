Unicode true
!include "MUI2.nsh"
Name "ERD Studio"
OutFile "../dist/ERD-Studio-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\ERD Studio"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\ERDStudio"
!define MUI_FINISHPAGE_RUN "$INSTDIR\app-files\ERD Studio.exe"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Vietnamese"
Section
  SetOutPath "$INSTDIR\app-files"
  File /r "../dist/win-unpacked/*.*"
  SetOutPath "$INSTDIR"
  File "icon.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\ERD Studio.lnk" "$INSTDIR\app-files\ERD Studio.exe" "" "$INSTDIR\icon.ico"
  CreateShortcut "$DESKTOP\ERD Studio.lnk" "$INSTDIR\app-files\ERD Studio.exe" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "ERD Studio"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\ERD Studio.lnk"
  Delete "$DESKTOP\ERD Studio.lnk"
  RMDir /r "$INSTDIR\app-files"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
SectionEnd
