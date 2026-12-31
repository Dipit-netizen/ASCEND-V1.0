Option Explicit
Dim shell, fs, args, root, system, rehearsal, action, desktopName, extra
Set shell = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
Set args = WScript.Arguments.Named
root = fs.GetParentFolderName(WScript.ScriptFullName)
system = shell.ExpandEnvironmentStrings("%SystemRoot%\System32")
rehearsal = args.Exists("rehearsal")
desktopName = "ASCEND"
extra = ""
If rehearsal Then
  desktopName = "ASCEND Rehearsal"
  extra = " --rehearsal"
End If

Function Quote(value)
  Quote = Chr(34) & value & Chr(34)
End Function

Sub Report(message, failed)
  If LCase(fs.GetFileName(WScript.FullName)) = "cscript.exe" Then
    WScript.Echo message
  Else
    Dim icon
    icon = 64
    If failed Then icon = 16
    MsgBox message, icon, desktopName
  End If
End Sub

Dim flag
If WScript.Arguments.Unnamed.Count <> 0 Then
  Report "Use /install, /stop or /rehearsal. Use no arguments to open ASCEND.", True
  WScript.Quit 1
End If
For Each flag In args
  If flag <> "rehearsal" And flag <> "install" And flag <> "stop" Then
    Report "Unknown launcher option. Use /install, /stop or /rehearsal.", True
    WScript.Quit 1
  End If
Next

If args.Exists("install") Then
  Dim link, path, iconPath, arguments
  path = fs.BuildPath(shell.SpecialFolders("Desktop"), desktopName & ".lnk")
  iconPath = fs.BuildPath(root, "public\assets\ascend-v1.ico")
  If Not fs.FileExists(iconPath) Then
    Report "The ASCEND North Star icon is missing from the project.", True
    WScript.Quit 1
  End If
  arguments = Quote(WScript.ScriptFullName)
  If rehearsal Then arguments = arguments & " /rehearsal"
  Set link = shell.CreateShortcut(path)
  If fs.FileExists(path) Then
    If LCase(link.TargetPath) <> LCase(fs.BuildPath(system,"wscript.exe")) Or LCase(link.Arguments) <> LCase(arguments) Then
      Report "A different shortcut already uses " & path & ". Rename it before installing ASCEND.", True
      WScript.Quit 1
    End If
  End If
  link.TargetPath = fs.BuildPath(system, "wscript.exe")
  link.Arguments = arguments
  link.WorkingDirectory = root
  link.IconLocation = iconPath & ",0"
  link.Description = "Open the local " & desktopName & " workspace"
  link.Save
  Report "Installed " & path, False
  WScript.Quit 0
End If

action = "start"
If args.Exists("stop") Then action = "stop"
Dim temp, note, cmd, result, message, stream
Set temp = fs.GetSpecialFolder(2)
note = fs.BuildPath(temp.Path, fs.GetTempName)
shell.Environment("Process")("ASCEND_LAUNCH_ERROR") = note
shell.CurrentDirectory = root
cmd = "node.exe " & Quote(fs.BuildPath(root,"desktop.mjs")) & " " & action & extra
On Error Resume Next
result = shell.Run(cmd, 0, True)
If Err.Number <> 0 Then result = 1
On Error GoTo 0
If result <> 0 Then
  message = "Could not launch ASCEND. Check that Node.js 24 is installed and that the project folder is accessible."
  If fs.FileExists(note) Then
    Set stream = fs.OpenTextFile(note,1)
    If Not stream.AtEndOfStream Then message = stream.ReadAll
    stream.Close
    fs.DeleteFile note
  End If
  Report message, True
ElseIf action = "stop" Then
  Report desktopName & " is stopped.", False
End If
WScript.Quit result
