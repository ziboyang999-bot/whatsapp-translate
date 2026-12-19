' WhatsApp Voice Helper silent launcher: no console window, no flash.
Option Explicit
Dim shell, fso, folder, scriptPath, pyw, candidates, i, batPath, file, text
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
scriptPath = folder & "\voice-helper.py"
pyw = ""
candidates = Array( _
  shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\Python\Python313\pythonw.exe", _
  shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\Python\Python312\pythonw.exe", _
  shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\Python\Python311\pythonw.exe", _
  shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Python313\pythonw.exe", _
  shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Python312\pythonw.exe", _
  "C:\Windows\pyw.exe")
For i = 0 To UBound(candidates)
  If fso.FileExists(candidates(i)) Then
    pyw = candidates(i)
    Exit For
  End If
Next
If pyw <> "" Then
  If LCase(Right(pyw, 7)) = "pyw.exe" And InStr(LCase(pyw), "python") = 0 Then
    shell.Run """" & pyw & """ -3 """ & scriptPath & """ --background", 0, False
  Else
    shell.Run """" & pyw & """ """ & scriptPath & """ --background", 0, False
  End If
Else
  ' Python not installed yet: run the installer bat hidden (winget silent).
  batPath = ""
  For Each file In fso.GetFolder(folder).Files
    If LCase(fso.GetExtensionName(file.Name)) = "bat" Then
      On Error Resume Next
      text = fso.OpenTextFile(file.Path, 1).ReadAll
      On Error GoTo 0
      If InStr(text, "DFY_SILENT_START") > 0 Then batPath = file.Path
    End If
  Next
  If batPath <> "" Then shell.Run "cmd /c """ & batPath & """ --hidden", 0, False
End If
