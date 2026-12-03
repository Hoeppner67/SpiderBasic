; PWA-Builder.pb
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; Console entry point for the PWA builder.
IncludeFile "PWA-Core.pbi"

If Not OpenConsole()
  End 4
EndIf
End CLI::Run()

; IDE Options = PureBasic 6.41 (Windows - x64)
; Optimizer
; EnableXP
; DPIAware
; Executable = PWA-Builder.exe