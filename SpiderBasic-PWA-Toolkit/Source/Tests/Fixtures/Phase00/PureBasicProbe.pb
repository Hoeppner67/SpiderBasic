; PureBasicProbe.pb
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

EnableExplicit

; Report a failed probe and terminate with a nonzero exit code.
Procedure Fail(Message.s)
  PrintN("FAIL: " + Message)
  End 1
EndProcedure

If OpenConsole() = 0
  End 1
EndIf

If CountProgramParameters() <> 1
  PrintN("Usage: PureBasicProbe.exe <existing empty test directory>")
  End 2
EndIf

Define Directory.s = ProgramParameter(0)
If FileSize(Directory) <> -2
  PrintN("Test directory does not exist")
  End 2
EndIf
If Right(Directory, 1) <> #PS$
  Directory + #PS$
EndIf

Define TextPath.s = Directory + "probe.txt"
Define ImagePath.s = Directory + "probe.png"
If FileSize(TextPath) <> -1 Or FileSize(ImagePath) <> -1
  PrintN("Test output already exists")
  End 2
EndIf

Define Quote.s = Chr(34)
If Not ParseJSON(0, "{" + Quote + "version" + Quote + ":1," + Quote + "name" + Quote + ":" + Quote + "demo" + Quote + "}")
  Fail("valid JSON: " + JSONErrorMessage())
EndIf
Define VersionValue.i = GetJSONMember(JSONValue(0), "version")
If JSONType(JSONValue(0)) <> #PB_JSON_Object Or JSONType(VersionValue) <> #PB_JSON_Number Or GetJSONInteger(VersionValue) <> 1
  Fail("JSON types or value")
EndIf
FreeJSON(0)
If ParseJSON(0, "{invalid")
  Fail("invalid JSON accepted")
EndIf
If JSONErrorMessage() = ""
  Fail("invalid JSON without error message")
EndIf
PrintN("PASS JSON validation")

Define File.i = CreateFile(#PB_Any, TextPath)
If Not File
  Fail("create UTF-8 test file")
EndIf
If Not WriteString(File, "abc", #PB_UTF8)
  Fail("write test file")
EndIf
CloseFile(File)
UseSHA2Fingerprint()
If LCase(FileFingerprint(TextPath, #PB_Cipher_SHA2, 256)) <> "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
  Fail("SHA-256")
EndIf
File = OpenFile(#PB_Any, TextPath)
If Not File
  Fail("open test file")
EndIf
Define Text.s = "Gr" + Chr(252) + Chr(223) + "e"
If Not WriteString(File, Text, #PB_UTF8)
  Fail("write Unicode text")
EndIf
CloseFile(File)
File = ReadFile(#PB_Any, TextPath)
If Not File
  Fail("read UTF-8 test file")
EndIf
If ReadString(File, #PB_UTF8) <> Text
  Fail("UTF-8 round trip")
EndIf
CloseFile(File)
If CreateFile(#PB_Any, Directory + "missing-parent" + #PS$ + "fail.txt")
  Fail("nonexistent parent accepted")
EndIf
PrintN("PASS file operations, UTF-8 and SHA-256")

UsePNGImageEncoder()
UsePNGImageDecoder()
If Not CreateImage(0, 192, 192)
  Fail("create image")
EndIf
If Not SaveImage(0, ImagePath, #PB_ImagePlugin_PNG)
  Fail("save PNG")
EndIf
FreeImage(0)
If Not LoadImage(0, ImagePath)
  Fail("load PNG")
EndIf
If ImageWidth(0) <> 192 Or ImageHeight(0) <> 192
  Fail("PNG dimensions")
EndIf
FreeImage(0)
PrintN("PASS PNG 192x192")
PrintN("PASS all probes")
End 0

; IDE Options = PureBasic 6.41 (Windows - x64)
; EnableXP
