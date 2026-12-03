; ModuleProbe.pb
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; Minimal console example for selected shared toolkit modules.
IncludeFile "..\Builder\PWA-Core.pbi"

If Not OpenConsole()
  End 4
EndIf

If Not Configuration::IsHexColor("#407e01")
  PrintN("Color validation failed")
  End 1
EndIf

If FileSystem::Relative("icons\icon-192.png") <> "icons/icon-192.png"
  PrintN("Relative path validation failed")
  End 1
EndIf

If FindString(ServiceWorker::Template(), "__VERSION__") = 0
  PrintN("Worker template is missing its version placeholder")
  End 1
EndIf

PrintN("Shared module example passed")
End 0

; IDE Options = PureBasic 6.41 (Windows - x64)
; EnableXP
