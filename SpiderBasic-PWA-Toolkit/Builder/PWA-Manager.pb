; PWA-Manager.pb
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; Graphical entry point and manager user interface.
#PWA_MANAGER = 1
IncludeFile "PWA-Core.pbi"

; Public entry point for the graphical manager.
; PWA_Manager module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; PWA_Manager - Present the project configuration and build interface.
; ===== Command Reference =====
;
; --- Public Commands ---
; PWA_Manager::Run() - Run the manager event loop.
;
DeclareModule PWA_Manager
  Declare.i Run()
EndDeclareModule

; Implement the manager's project editor and actions.
Module PWA_Manager
  Declare RefreshResources()
  Declare RefreshIconPreview()
  Declare.s ListToText(List Values.s())
  Declare.i BackgroundModeIndex(Mode.s)
  Declare.s BackgroundModeValue(Index.i)

  Enumeration 1000
    #Window
    #Panel
    #New
    #Open
    #Save
    #SaveAs
    #Recent
    #GeneralName
    #GeneralShortName
    #GeneralDescription
    #GeneralVersion
    #GeneralTheme
    #GeneralBackground
    #GeneralThemeButton
    #GeneralBackgroundButton
    #GeneralDisplay
    #GeneralOrientation
    #GeneralProjectDir
    #GeneralProjectBrowse
    #GeneralOutput
    #GeneralOutputBrowse
    #GeneralHtml
    #GeneralHtmlBrowse
    #GeneralStartURL
    #GeneralScope
    #IconSource
    #IconSourceBrowse
    #IconInfo
    #IconPreview
    #IconMargin
    #IconMarginValue
    #IconBackgroundMode
    #IconBackgroundColor
    #IconBackgroundButton
    #IconOverwrite
    #IconGen192
    #IconGen512
    #IconGenMaskable
    #IconGenApple
    #IconGenFavicon32
    #IconGenFavicon16
    #IconPath192
    #IconPath512
    #IconPathMaskable
    #IconPathApple
    #IconPathFavicon32
    #IconPathFavicon16
    #IconBrowse192
    #IconBrowse512
    #IconBrowseMaskable
    #IconBrowseApple
    #IconBrowseFavicon32
    #IconBrowseFavicon16
    #ResourceList
    #ResourceAddFiles
    #ResourceAddDirectory
    #ResourceAddExisting
    #ResourceRemove
    #ResourceTarget
    #ResourceApplyTarget
    #ResourceOffline
    #OfflineDiscovery
    #OfflineStatic
    #OfflineFallback
    #OfflineDirectories
    #OfflineExcluded
    #OfflineRuntime
    #OfflineAllowlist
    #OfflineMaxEntries
    #OfflineMaxBytes
    #DiagReport
    #DiagCopy
    #DiagSave
    #Validate
    #Diagnose
    #DryRun
    #Build
    #OpenExplorer
    #OpenManifest
    #Progress
    #Status
  EndEnumeration

  Global ConfigFile.s, ReportText.s, StatusText.s, PreviewImage.i, Changed.i, DeferRefresh.i, ImportCount.i
  Global Dim IconGenerateGadgets.i(5)
  Global Dim IconPathGadgets.i(5)
  Global Dim IconBrowseGadgets.i(5)
  Global Dim IconKeys.s(5)
  Global Dim IconSizes.i(5)

  ; ===== Internal Procedures =====

  ; Format a native color as hexadecimal RGB.
  Procedure.s ColorText(Color.l)
    ProcedureReturn "#" + RSet(Hex(Red(Color), #PB_Byte), 2, "0") + RSet(Hex(Green(Color), #PB_Byte), 2, "0") + RSet(Hex(Blue(Color), #PB_Byte), 2, "0")
  EndProcedure

  ; Convert hexadecimal RGB text to a native color.
  Procedure.l TextColor(Value.s)
    If Len(Value) <> 7 Or Left(Value, 1) <> "#"
      ProcedureReturn RGB(255, 255, 255)
    EndIf
    ProcedureReturn RGB(Val("$" + Mid(Value, 2, 2)), Val("$" + Mid(Value, 4, 2)), Val("$" + Mid(Value, 6, 2)))
  EndProcedure

  ; Update the manager status display.
  Procedure.i SetStatus(Text.s)
    StatusText = Text
    SetGadgetText(#Status, Text)
    ProcedureReturn #True
  EndProcedure

  ; Resolve the recent-projects storage path.
  Procedure.s RecentFile()
    Protected Directory.s, Base.s
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      Base = GetEnvironmentVariable("APPDATA")
      If Base = ""
        Base = GetTemporaryDirectory()
      EndIf
    CompilerElse
      Base = GetEnvironmentVariable("XDG_CONFIG_HOME")
      If Base = ""
        Base = GetEnvironmentVariable("HOME")
        If Base = ""
          Base = GetTemporaryDirectory()
        Else
          Base + "/.config"
        EndIf
      EndIf
    CompilerEndIf
    If FileSize(Base) <> -2 And Not CreateDirectory(Base)
      Base = GetTemporaryDirectory()
    EndIf
    Directory = Base + "/SpiderBasicPWA"
    If FileSize(Directory) <> -2 And Not CreateDirectory(Directory)
      ProcedureReturn Base + "/recent-projects.txt"
    EndIf
    ProcedureReturn Directory + "/recent-projects.txt"
  EndProcedure

  ; Load the recently used projects.
  Procedure LoadRecent()
    Protected File.i, Value.s, Path.s = RecentFile()
    ClearGadgetItems(#Recent)
    File = ReadFile(#PB_Any, Path)
    If File
      While Not Eof(File)
        Value = ReadString(File, #PB_UTF8)
        If Value <> "" And FileSize(Value) >= 0
          AddGadgetItem(#Recent, -1, Value)
        EndIf
      Wend
      CloseFile(File)
    EndIf
  EndProcedure

  ; Save the recently used projects.
  Procedure SaveRecent()
    Protected File.i, Path.s = RecentFile(), Index.i, Current.s
    NewList Values.s()
    If ConfigFile <> ""
      AddElement(Values())
      Values() = ConfigFile
    EndIf
    For Index = 0 To CountGadgetItems(#Recent) - 1
      Current = GetGadgetItemText(#Recent, Index)
      If Current <> "" And LCase(Current) <> LCase(ConfigFile)
        AddElement(Values())
        Values() = Current
      EndIf
      If ListSize(Values()) >= 10
        Break
      EndIf
    Next
    File = CreateFile(#PB_Any, Path)
    If File
      ForEach Values()
        WriteStringN(File, Values(), #PB_UTF8)
      Next
      CloseFile(File)
    EndIf
    LoadRecent()
  EndProcedure

  ; Register a managed resource in the project.
  Procedure.i AddManaged(Source.s, Target.s, Offline.i)
    Protected Index.i, Existing.s, TargetFull.s, Overwrite.i
    Target = FileSystem::Relative(Target)
    If Target = ""
      MessageRequester("SpiderBasic PWA Manager", "Der relative Zielpfad ist ungültig.")
      ProcedureReturn #False
    EndIf
    ForEach Configuration::Managed()
      If LCase(Configuration::Managed()\Target) = LCase(Target)
        MessageRequester("SpiderBasic PWA Manager", "Der Zielpfad ist bereits in der Ressourcenverwaltung vorhanden: " + Target)
        ProcedureReturn #False
      EndIf
    Next
    TargetFull = Configuration::Root + Target
    If Source <> "" And FileSize(TargetFull) >= 0
      UseSHA2Fingerprint()
      If FileFingerprint(Source, #PB_Cipher_SHA2, 256) <> FileFingerprint(TargetFull, #PB_Cipher_SHA2, 256)
        If MessageRequester("Zielkonflikt", "Die Zieldatei existiert bereits. Darf der PWA-Builder sie bei der Erstellung ersetzen?" + #CRLF$ + Target, #PB_MessageRequester_YesNo) = #PB_MessageRequester_Yes
          Overwrite = #True
        EndIf
      EndIf
    EndIf
    AddElement(Configuration::Managed())
    Configuration::Managed()\Source = Source
    Configuration::Managed()\Target = Target
    Configuration::Managed()\Offline = Offline
    Configuration::Managed()\Overwrite = Overwrite
    If Not DeferRefresh
      SortStructuredList(Configuration::Managed(), #PB_Sort_Ascending, OffsetOf(Configuration::ManagedResource\Target), #PB_String)
      RefreshResources()
    EndIf
    Changed = #True
    ProcedureReturn #True
  EndProcedure

  ; Check whether a path belongs to a configured icon.
  Procedure.i IsIconPath(Path.s)
    ProcedureReturn Bool(LCase(Path) = LCase(Configuration::Icon192) Or LCase(Path) = LCase(Configuration::Icon512) Or LCase(Path) = LCase(Configuration::IconMaskable512) Or LCase(Path) = LCase(Configuration::AppleTouchIcon) Or LCase(Path) = LCase(Configuration::Favicon32) Or LCase(Path) = LCase(Configuration::Favicon16))
  EndProcedure

  ; Populate the controls from the project configuration.
  Procedure ShowConfiguration()
    Protected Index.i, Target.s
    SetGadgetText(#GeneralName, Configuration::Name)
    SetGadgetText(#GeneralShortName, Configuration::ShortName)
    SetGadgetText(#GeneralDescription, Configuration::Description)
    SetGadgetText(#GeneralVersion, Configuration::AppVersion)
    SetGadgetText(#GeneralTheme, Configuration::Theme)
    SetGadgetText(#GeneralBackground, Configuration::Background)
    SetGadgetText(#GeneralProjectDir, Configuration::ProjectDirectory)
    SetGadgetText(#GeneralOutput, Left(Configuration::Root, Len(Configuration::Root) - 1))
    SetGadgetText(#GeneralHtml, Configuration::Entry)
    SetGadgetText(#GeneralStartURL, Configuration::StartURL)
    SetGadgetText(#GeneralScope, Configuration::Scope)
    SetGadgetText(#IconSource, Configuration::IconSource)
    Select Configuration::Display
      Case "standalone" : SetGadgetState(#GeneralDisplay, 0)
      Case "fullscreen" : SetGadgetState(#GeneralDisplay, 1)
      Case "minimal-ui" : SetGadgetState(#GeneralDisplay, 2)
      Case "browser" : SetGadgetState(#GeneralDisplay, 3)
    EndSelect
    Select Configuration::Orientation
      Case "any" : SetGadgetState(#GeneralOrientation, 0)
      Case "natural" : SetGadgetState(#GeneralOrientation, 1)
      Case "landscape" : SetGadgetState(#GeneralOrientation, 2)
      Case "portrait" : SetGadgetState(#GeneralOrientation, 3)
      Case "landscape-primary" : SetGadgetState(#GeneralOrientation, 4)
      Case "portrait-primary" : SetGadgetState(#GeneralOrientation, 5)
      Case "landscape-secondary" : SetGadgetState(#GeneralOrientation, 6)
      Case "portrait-secondary" : SetGadgetState(#GeneralOrientation, 7)
    EndSelect
    SetGadgetText(#OfflineDirectories, ListToText(Configuration::Directories()))
    SetGadgetText(#OfflineExcluded, ListToText(Configuration::Excluded()))
    SetGadgetText(#OfflineAllowlist, ListToText(Configuration::RuntimeAllowlist()))
    SetGadgetText(#OfflineMaxEntries, Str(Configuration::RuntimeCacheMaxEntries))
    SetGadgetText(#OfflineMaxBytes, Str(Configuration::RuntimeCacheMaxBytes))
    SetGadgetState(#OfflineDiscovery, Configuration::DiscoveryEnabled)
    SetGadgetState(#OfflineStatic, Configuration::StaticAnalysis)
    SetGadgetState(#OfflineFallback, Configuration::NavigationFallback)
    SetGadgetState(#OfflineRuntime, Configuration::RuntimeCacheEnabled)
    SetGadgetText(#IconMarginValue, Str(Configuration::IconMargin))
    SetGadgetState(#IconMargin, Configuration::IconMargin)
    SetGadgetState(#IconBackgroundMode, BackgroundModeIndex(Configuration::IconBackgroundMode))
    SetGadgetText(#IconBackgroundColor, Configuration::IconBackground)
    SetGadgetState(#IconOverwrite, Configuration::IconOverwrite)
    For Index = 0 To 5
      SetGadgetState(IconGenerateGadgets(Index), Configuration::IsGeneratedIcon(IconKeys(Index)))
      Select IconKeys(Index)
        Case "icon192" : Target = Configuration::Icon192
        Case "icon512" : Target = Configuration::Icon512
        Case "maskable512" : Target = Configuration::IconMaskable512
        Case "appleTouchIcon" : Target = Configuration::AppleTouchIcon
        Case "favicon32" : Target = Configuration::Favicon32
        Case "favicon16" : Target = Configuration::Favicon16
      EndSelect
      SetGadgetText(IconPathGadgets(Index), Target)
    Next
    RefreshResources()
    RefreshIconPreview()
  EndProcedure

  ; Load a project and refresh the user interface.
  Procedure.i LoadProject(Path.s)
    Protected Previous.s = ConfigFile
    If Not Configuration::Load(Path, "", "")
      MessageRequester("Konfiguration konnte nicht geöffnet werden", Diagnostics::LastMessage)
      ConfigFile = ""
      If Previous <> "" And LoadProject(Previous)
        SetStatus("Konfiguration konnte nicht geöffnet werden; vorheriges Projekt wiederhergestellt.")
      Else
        SetStatus("Konfiguration konnte nicht geöffnet werden.")
      EndIf
      ProcedureReturn #False
    EndIf
    ConfigFile = Configuration::ConfigPath
    ForEach Configuration::Resources()
      If Not IsIconPath(Configuration::Resources()) And Configuration::FindManaged(Configuration::Resources()) < 0
        AddElement(Configuration::Managed())
        Configuration::Managed()\Target = Configuration::Resources()
        Configuration::Managed()\Offline = #True
      EndIf
    Next
    ShowConfiguration()
    SaveRecent()
    Changed = #False
    SetStatus("Projekt geöffnet: " + ConfigFile)
    ProcedureReturn #True
  EndProcedure

  ; Convert a string list to comma-separated text.
  Procedure.s ListToText(List Values.s())
    Protected Result.s
    ForEach Values()
      If Result <> "" : Result + ", " : EndIf
      Result + Values()
    Next
    ProcedureReturn Result
  EndProcedure

  ; Parse comma-separated text into a string list.
  Procedure ParseCommaList(Text.s, List Values.s())
    Protected Index.i, Value.s
    ClearList(Values())
    For Index = 1 To CountString(Text, ",") + 1
      Value = Trim(StringField(Text, Index, ","))
      If Value <> ""
        AddElement(Values())
        Values() = Value
      EndIf
    Next
  EndProcedure

  ; Map a background mode to its selection index.
  Procedure.i BackgroundModeIndex(Mode.s)
    Select Mode
      Case "transparent" : ProcedureReturn 0
      Case "theme" : ProcedureReturn 1
      Case "background" : ProcedureReturn 2
      Case "custom" : ProcedureReturn 3
    EndSelect
    ProcedureReturn 1
  EndProcedure

  ; Map a selection index to its background mode.
  Procedure.s BackgroundModeValue(Index.i)
    Select Index
      Case 0 : ProcedureReturn "transparent"
      Case 1 : ProcedureReturn "theme"
      Case 2 : ProcedureReturn "background"
      Case 3 : ProcedureReturn "custom"
    EndSelect
    ProcedureReturn "theme"
  EndProcedure

  ; Validate an integer field against its allowed range.
  Procedure.i IsIntegerInRange(Text.s, Minimum.q, Maximum.q)
    Protected Value.q = Val(Text)
    ProcedureReturn Bool(Str(Value) = Trim(Text) And Value >= Minimum And Value <= Maximum)
  EndProcedure

  ; Validate the current user interface inputs.
  Procedure.i ValidateFields()
    Protected Index.i, Output.s, Html.s, Value.s, Inner.s
    If Trim(GetGadgetText(#GeneralName)) = "" Or Trim(GetGadgetText(#GeneralShortName)) = ""
      MessageRequester("Eingabe prüfen", "App-Name und Kurzname dürfen nicht leer sein.")
      ProcedureReturn #False
    EndIf
    If Not Configuration::IsHexColor(GetGadgetText(#GeneralTheme)) Or Not Configuration::IsHexColor(GetGadgetText(#GeneralBackground)) Or Not Configuration::IsHexColor(GetGadgetText(#IconBackgroundColor))
      MessageRequester("Eingabe prüfen", "Theme-, Hintergrund- und Icon-Hintergrundfarbe müssen im Format #RRGGBB angegeben werden.")
      ProcedureReturn #False
    EndIf
    Output = FileSystem::Absolute(GetGadgetText(#GeneralOutput))
    Html = Trim(GetGadgetText(#GeneralHtml))
    If Output = "" Or FileSize(Output) <> -2 Or Html = "" Or FileSize(Output + "/" + Html) < 0
      MessageRequester("Eingabe prüfen", "Exportverzeichnis oder HTML-Einstiegsdatei fehlt.")
      ProcedureReturn #False
    EndIf
    Value = GetGadgetText(#GeneralStartURL)
    If Value <> "" And (Left(Value, 2) <> "./" Or FileSystem::Relative(Mid(Value, 3)) = "" Or FindString(Value, "?") Or FindString(Value, "#"))
      MessageRequester("Eingabe prüfen", "Die Start-URL muss leer oder ein relativer Pfad der Form ./datei.html sein.")
      ProcedureReturn #False
    EndIf
    Value = GetGadgetText(#GeneralScope)
    Inner = ""
    If Len(Value) > 3
      Inner = Mid(Value, 3, Len(Value) - 3)
    EndIf
    If Value <> "./" And (Left(Value, 2) <> "./" Or Right(Value, 1) <> "/" Or FindString(Value, "\") Or FileSystem::Relative(Inner) = "")
      MessageRequester("Eingabe prüfen", "Der Scope muss ./ oder ein relativer Verzeichnispfad der Form ./ordner/ sein.")
      ProcedureReturn #False
    EndIf
    For Index = 0 To 5
      Value = Trim(GetGadgetText(IconPathGadgets(Index)))
      If (Index < 2 Or Value <> "") And FileSystem::Relative(Value) = ""
        MessageRequester("Eingabe prüfen", "Der Icon-Zielpfad ist leer oder ungültig: " + IconKeys(Index))
        ProcedureReturn #False
      EndIf
      If GetGadgetState(IconGenerateGadgets(Index)) And GetGadgetText(#IconSource) = ""
        MessageRequester("Icon-Quelle", "Wähle zuerst eine PNG-Vorlage oder deaktiviere die Icon-Generierung.")
        ProcedureReturn #False
      EndIf
    Next
    If Not IsIntegerInRange(GetGadgetText(#IconMarginValue), 0, 40)
      MessageRequester("Eingabe prüfen", "Der Icon-Rand muss eine ganze Zahl von 0 bis 40 sein.")
      ProcedureReturn #False
    EndIf
    If Not IsIntegerInRange(GetGadgetText(#OfflineMaxEntries), 1, 1000) Or Not IsIntegerInRange(GetGadgetText(#OfflineMaxBytes), 1, 268435456)
      MessageRequester("Eingabe prüfen", "Runtime-Cache: Einträge 1 bis 1000, Bytes 1 bis 268435456.")
      ProcedureReturn #False
    EndIf
    If GetGadgetState(#OfflineRuntime) And Trim(GetGadgetText(#OfflineAllowlist)) = ""
      MessageRequester("Eingabe prüfen", "Der Runtime-Cache benötigt mindestens einen Allowlist-Eintrag.")
      ProcedureReturn #False
    EndIf
    ProcedureReturn #True
  EndProcedure

  ; Transfer user interface settings and save the project.
  Procedure.i SaveProject(Path.s)
    Protected Index.i, Mode.s, Output.s, Target.s, NewRoot.s, PreviousRoot.s, PreviousConfigPath.s, PreviousOutputConfig.s, PreviousProjectDirectory.s
    If Not ValidateFields()
      ProcedureReturn #False
    EndIf
    PreviousRoot = Configuration::Root
    PreviousConfigPath = Configuration::ConfigPath
    PreviousOutputConfig = Configuration::OutputConfig
    PreviousProjectDirectory = Configuration::ProjectDirectory
    Configuration::Name = Trim(GetGadgetText(#GeneralName))
    Configuration::ShortName = Trim(GetGadgetText(#GeneralShortName))
    Configuration::Description = GetGadgetText(#GeneralDescription)
    Configuration::AppVersion = Trim(GetGadgetText(#GeneralVersion))
    Configuration::Theme = GetGadgetText(#GeneralTheme)
    Configuration::Background = GetGadgetText(#GeneralBackground)
    Configuration::ProjectDirectory = FileSystem::Absolute(GetGadgetText(#GeneralProjectDir))
    NewRoot = ReplaceString(FileSystem::Absolute(GetGadgetText(#GeneralOutput)), "\", "/")
    If Right(NewRoot, 1) <> "/" : NewRoot + "/" : EndIf
    If LCase(NewRoot) <> LCase(Configuration::Root)
      Configuration::OutputConfig = ""
    EndIf
    Configuration::Root = NewRoot
    Configuration::Entry = Trim(GetGadgetText(#GeneralHtml))
    Configuration::StartURL = GetGadgetText(#GeneralStartURL)
    Configuration::Scope = GetGadgetText(#GeneralScope)
    Select GetGadgetState(#GeneralDisplay)
      Case 0 : Configuration::Display = "standalone"
      Case 1 : Configuration::Display = "fullscreen"
      Case 2 : Configuration::Display = "minimal-ui"
      Case 3 : Configuration::Display = "browser"
    EndSelect
    Select GetGadgetState(#GeneralOrientation)
      Case 0 : Configuration::Orientation = "any"
      Case 1 : Configuration::Orientation = "natural"
      Case 2 : Configuration::Orientation = "landscape"
      Case 3 : Configuration::Orientation = "portrait"
      Case 4 : Configuration::Orientation = "landscape-primary"
      Case 5 : Configuration::Orientation = "portrait-primary"
      Case 6 : Configuration::Orientation = "landscape-secondary"
      Case 7 : Configuration::Orientation = "portrait-secondary"
    EndSelect
    Configuration::IconSource = GetGadgetText(#IconSource)
    If Configuration::IconSource <> ""
      Configuration::IconSource = FileSystem::Absolute(Configuration::IconSource)
    EndIf
    Configuration::IconMargin = Val(GetGadgetText(#IconMarginValue))
    Configuration::IconBackgroundMode = BackgroundModeValue(GetGadgetState(#IconBackgroundMode))
    Configuration::IconBackground = GetGadgetText(#IconBackgroundColor)
    Configuration::IconOverwrite = GetGadgetState(#IconOverwrite)
    Configuration::Icon192 = FileSystem::Relative(GetGadgetText(#IconPath192))
    Configuration::Icon512 = FileSystem::Relative(GetGadgetText(#IconPath512))
    Configuration::IconMaskable512 = FileSystem::Relative(GetGadgetText(#IconPathMaskable))
    Configuration::AppleTouchIcon = FileSystem::Relative(GetGadgetText(#IconPathApple))
    Configuration::Favicon32 = FileSystem::Relative(GetGadgetText(#IconPathFavicon32))
    Configuration::Favicon16 = FileSystem::Relative(GetGadgetText(#IconPathFavicon16))
    ClearList(Configuration::GeneratedIcons())
    For Index = 0 To 5
      If GetGadgetState(IconGenerateGadgets(Index))
        AddElement(Configuration::GeneratedIcons())
        Configuration::GeneratedIcons() = IconKeys(Index)
      EndIf
    Next
    Configuration::DiscoveryEnabled = GetGadgetState(#OfflineDiscovery)
    Configuration::StaticAnalysis = GetGadgetState(#OfflineStatic)
    Configuration::NavigationFallback = GetGadgetState(#OfflineFallback)
    Configuration::RuntimeCacheEnabled = GetGadgetState(#OfflineRuntime)
    Configuration::RuntimeCacheMaxEntries = Val(GetGadgetText(#OfflineMaxEntries))
    Configuration::RuntimeCacheMaxBytes = Val(GetGadgetText(#OfflineMaxBytes))
    ParseCommaList(GetGadgetText(#OfflineDirectories), Configuration::Directories())
    ParseCommaList(GetGadgetText(#OfflineExcluded), Configuration::Excluded())
    ParseCommaList(GetGadgetText(#OfflineAllowlist), Configuration::RuntimeAllowlist())
    If Path = ""
      Path = ConfigFile
    EndIf
    If Path = ""
      Path = SaveFileRequester("PWA-Projektkonfiguration speichern", "pwa.config.pwa.json", "PWA-Projekt (*.pwa.json)|*.pwa.json|JSON-Datei (*.json)|*.json", 0)
      If Path = "" : ProcedureReturn #False : EndIf
    EndIf
    If LCase(Path) <> LCase(ConfigFile) And FileSize(Path) >= 0
      If Not Configuration::IsProjectFile(Path)
        SetStatus("Speichern abgebrochen: vorhandene Datei ist kein PWA-Projekt.")
        MessageRequester("Speichern abgebrochen", "Die vorhandene Datei ist keine eindeutig erkannte PWA-Projektkonfiguration. Wählen Sie einen neuen Dateinamen.")
        Configuration::Root = PreviousRoot
        Configuration::ConfigPath = PreviousConfigPath
        Configuration::OutputConfig = PreviousOutputConfig
        Configuration::ProjectDirectory = PreviousProjectDirectory
        ProcedureReturn #False
      EndIf
      If MessageRequester("PWA-Projekt ersetzen", "Die vorhandene PWA-Projektdatei darf ersetzt werden?" + #CRLF$ + FileSystem::Absolute(Path), #PB_MessageRequester_YesNo) <> #PB_MessageRequester_Yes
        Configuration::Root = PreviousRoot
        Configuration::ConfigPath = PreviousConfigPath
        Configuration::OutputConfig = PreviousOutputConfig
        Configuration::ProjectDirectory = PreviousProjectDirectory
        ProcedureReturn #False
      EndIf
    EndIf
    If Not Configuration::Save(Path)
      SetStatus("Speichern fehlgeschlagen.")
      MessageRequester("Speichern fehlgeschlagen", Diagnostics::LastMessage)
      Configuration::Root = PreviousRoot
      Configuration::ConfigPath = PreviousConfigPath
      Configuration::OutputConfig = PreviousOutputConfig
      Configuration::ProjectDirectory = PreviousProjectDirectory
      ProcedureReturn #False
    EndIf
    ConfigFile = Configuration::ConfigPath
    SaveRecent()
    Changed = #False
    SetStatus("Projekt gespeichert: " + ConfigFile)
    ProcedureReturn #True
  EndProcedure

  ; Refresh the resource list display.
  Procedure RefreshResources()
    Protected Source.s, Target.s, State.s, Kind.s, Size.q, Row.i, Index.i
    ClearGadgetItems(#ResourceList)
    ForEach Configuration::Managed()
      Source = Configuration::Managed()\Source
      Target = Configuration::Managed()\Target
      If Source = ""
        Kind = "App-Datei"
        If FileSize(Configuration::Root + Target) >= 0
          Size = FileSize(Configuration::Root + Target)
          State = "Vorhanden"
        Else
          Size = 0
          State = "Fehlt nach Export"
        EndIf
      Else
        Kind = "Quelldatei"
        If FileSize(Source) >= 0
          Size = FileSize(Source)
          State = "Bereitgestellt"
        Else
          Size = 0
          State = "Quelle fehlt"
        EndIf
        If FileSize(Configuration::Root + Target) >= 0 And FileFingerprint(Source, #PB_Cipher_SHA2, 256) <> FileFingerprint(Configuration::Root + Target, #PB_Cipher_SHA2, 256) And Not Configuration::Managed()\Overwrite
          State = "Zielkonflikt"
        EndIf
      EndIf
      Row = AddGadgetItem(#ResourceList, -1, GetFilePart(Target) + Chr(10) + Source + Chr(10) + Target + Chr(10) + Kind + Chr(10) + Str(Size) + " B" + Chr(10) + Bool(Configuration::Managed()\Offline) + Chr(10) + State)
    Next
    Index = GetGadgetState(#ResourceList)
    If Index >= 0 And Index < ListSize(Configuration::Managed())
      SelectElement(Configuration::Managed(), Index)
      SetGadgetText(#ResourceTarget, Configuration::Managed()\Target)
      SetGadgetState(#ResourceOffline, Configuration::Managed()\Offline)
    Else
      SetGadgetText(#ResourceTarget, "")
      SetGadgetState(#ResourceOffline, #False)
    EndIf
  EndProcedure

  ; Resolve a selected path relative to the export directory.
  Procedure.i RelativeToExport(Path.s)
    Protected Full.s = ReplaceString(FileSystem::Absolute(Path), "\", "/")
    Protected Root.s = ReplaceString(Configuration::Root, "\", "/")
    If Right(Root, 1) <> "/" : Root + "/" : EndIf
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
    If Left(LCase(Full), Len(Root)) <> LCase(Root) Or Not FileSystem::SafePath(Full)
    CompilerElse
    If Left(Full, Len(Root)) <> Root Or Not FileSystem::SafePath(Full)
    CompilerEndIf
      ProcedureReturn #False
    EndIf
    SetGadgetText(#ResourceTarget, Mid(Full, Len(Root) + 1))
    ProcedureReturn #True
  EndProcedure

  ; Add files from a selected directory recursively.
  Procedure.i AddDirectoryRecursive(SourceDir.s, RelativeDir.s, Depth.i)
    Protected Directory.i, Name.s, Full.s, Target.s
    If Depth > 64 Or ImportCount > 10000
      MessageRequester("Verzeichnis importieren", "Das Verzeichnis ist zu tief verschachtelt oder enthält mehr als 10000 Dateien.")
      ProcedureReturn #False
    EndIf
    Directory = ExamineDirectory(#PB_Any, SourceDir, "*")
    If Not Directory
      ProcedureReturn #False
    EndIf
    While NextDirectoryEntry(Directory)
      Name = DirectoryEntryName(Directory)
      If Name = "." Or Name = ".."
        Continue
      EndIf
      Full = SourceDir + "/" + Name
      If Not FileSystem::SafePath(Full)
        Continue
      EndIf
      If DirectoryEntryType(Directory) = #PB_DirectoryEntry_Directory
        If Not AddDirectoryRecursive(Full, RelativeDir + "/" + Name, Depth + 1)
          FinishDirectory(Directory)
          ProcedureReturn #False
        EndIf
      Else
        ImportCount + 1
        If ImportCount > 10000
          FinishDirectory(Directory)
          MessageRequester("Verzeichnis importieren", "Das Verzeichnis enthält mehr als 10000 Dateien.")
          ProcedureReturn #False
        EndIf
        Target = "assets/" + RelativeDir + "/" + Name
        If Not AddManaged(Full, Target, #True)
          FinishDirectory(Directory)
          ProcedureReturn #False
        EndIf
      EndIf
    Wend
    FinishDirectory(Directory)
    ProcedureReturn #True
  EndProcedure

  ; Regenerate and display the icon previews.
  Procedure RefreshIconPreview()
    Protected Source.s = GetGadgetText(#IconSource), Temp.s, Mode.s, Background.s, Size.i, Info.s
    If PreviewImage
      SetGadgetState(#IconPreview, 0)
      FreeImage(PreviewImage)
      PreviewImage = 0
    EndIf
    If Source = "" Or FileSize(Source) < 0
      SetGadgetText(#IconInfo, "Wähle eine PNG-Vorlage. Empfohlen: quadratisch, mindestens 512×512 Pixel, ideal 1024×1024.")
      SetGadgetState(#IconPreview, 0)
      ProcedureReturn
    EndIf
    UsePNGImageDecoder()
    PreviewImage = LoadImage(#PB_Any, Source)
    If Not PreviewImage Or ImageFormat(PreviewImage) <> #PB_ImagePlugin_PNG
      If PreviewImage
        FreeImage(PreviewImage)
        PreviewImage = 0
      EndIf
      SetGadgetText(#IconInfo, "Die Quelldatei ist kein lesbares PNG.")
      ProcedureReturn
    EndIf
    Info = GetFilePart(Source) + " — " + Str(ImageWidth(PreviewImage)) + " × " + Str(ImageHeight(PreviewImage)) + " px"
    If IconGenerator::HasTransparency(Source)
      Info + " — transparent"
    Else
      Info + " — ohne erkannte Transparenz"
    EndIf
    If ImageWidth(PreviewImage) < 512 Or ImageHeight(PreviewImage) < 512
      Info + " — Warnung: kleine Vorlage"
    EndIf
    If ImageWidth(PreviewImage) <> ImageHeight(PreviewImage)
      Info + " — Seitenverhältnis bleibt erhalten"
    EndIf
    SetGadgetText(#IconInfo, Info)
    FreeImage(PreviewImage)
    PreviewImage = 0
    Mode = BackgroundModeValue(GetGadgetState(#IconBackgroundMode))
    Background = GetGadgetText(#IconBackgroundColor)
    Temp = GetTemporaryDirectory() + "SpiderBasic-PWA-preview-" + Str(Date()) + "-" + Str(Random(2147483647)) + ".png"
    If IconGenerator::Generate(Source, Temp, 256, Val(GetGadgetText(#IconMarginValue)), Mode, Background, #True)
      PreviewImage = LoadImage(#PB_Any, Temp)
      If PreviewImage
        If StartDrawing(ImageOutput(PreviewImage))
          DrawingMode(#PB_2DDrawing_Outlined)
          Circle(128, 128, 102, RGB(255, 0, 170))
          StopDrawing()
        EndIf
        SetGadgetState(#IconPreview, ImageID(PreviewImage))
      EndIf
      DeleteFile(Temp)
    EndIf
  EndProcedure

  ; Wrap a command-line argument in double quotes.
  Procedure.s Quote(Value.s)
    ProcedureReturn Chr(34) + Value + Chr(34)
  EndProcedure

  ; Select the platform's default file or folder opener.
  Procedure.i OpenDefault(Path.s)
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      ProcedureReturn RunProgram("explorer.exe", Quote(Path), "")
    CompilerElseIf #PB_Compiler_OS = #PB_OS_MacOS
      ProcedureReturn RunProgram("open", Quote(Path), "")
    CompilerElse
      ProcedureReturn RunProgram("xdg-open", Quote(Path), "")
    CompilerEndIf
  EndProcedure

  ; Return the native executable suffix for a sibling program.
  Procedure.s ExecutableSuffix()
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      ProcedureReturn ".exe"
    CompilerElse
      ProcedureReturn ""
    CompilerEndIf
  EndProcedure

  ; Run the CLI builder and display its output.
  Procedure.s RunBuilder(Mode.s, DryRun.i = #False)
    Protected Builder.s, Params.s, Program.i, Output.s, Line.s, ExitCode.i, ReportFile.s
    If Not SaveProject("")
      SetStatus("Konfiguration wurde nicht gespeichert; Vorgang abgebrochen.")
      ProcedureReturn "Konfiguration wurde nicht gespeichert; Vorgang abgebrochen."
    EndIf
    Builder = GetPathPart(ProgramFilename()) + "PWA-Builder" + ExecutableSuffix()
    If FileSize(Builder) < 0
      MessageRequester("PWA-Builder fehlt", "PWA-Builder muss im selben Ordner wie PWA-Manager liegen:" + #CRLF$ + Builder)
      SetStatus("Der CLI-Builder wurde nicht gefunden.")
      ProcedureReturn "Der CLI-Builder wurde nicht gefunden."
    EndIf
    Params = Mode + " " + Quote(ConfigFile)
    If DryRun
      Params + " --dry-run"
    EndIf
    If Mode = "--diagnose"
      ReportFile = GetTemporaryDirectory() + "SpiderBasic-PWA-report-" + Str(Date()) + "-" + Str(Random(2147483647)) + ".json"
      Params + " --report " + Quote(ReportFile)
    EndIf
    SetGadgetState(#Progress, 5)
    SetStatus("Builder läuft: " + Mode)
    Program = RunProgram(Builder, Params, GetPathPart(ConfigFile), #PB_Program_Open | #PB_Program_Read | #PB_Program_Error)
    If Not Program
      SetGadgetState(#Progress, 0)
      SetStatus("PWA-Builder konnte nicht gestartet werden.")
      ProcedureReturn "PWA-Builder konnte nicht gestartet werden."
    EndIf
    DisableWindow(#Window, #True)
    While ProgramRunning(Program)
      While AvailableProgramOutput(Program)
        Line = ReadProgramString(Program)
        Output + Line + #CRLF$
      Wend
      SetGadgetText(#DiagReport, Output)
      SetGadgetState(#Progress, (GetGadgetState(#Progress) + 3) % 95)
      WindowEvent()
      Delay(30)
    Wend
    While AvailableProgramOutput(Program)
      Output + ReadProgramString(Program) + #CRLF$
    Wend
    Repeat
      Line = ReadProgramError(Program)
      If Line = "" : Break : EndIf
      Output + "Fehler: " + Line + #CRLF$
    ForEver
    ExitCode = ProgramExitCode(Program)
    CloseProgram(Program)
    DisableWindow(#Window, #False)
    If Mode = "--diagnose" And FileSize(ReportFile) >= 0
      Protected Report.String
      If FileSystem::ReadUTF8(ReportFile, @Report)
        Output = Report\s
      EndIf
      DeleteFile(ReportFile)
    EndIf
    ReportText = Output
    SetGadgetText(#DiagReport, ReportText)
    SetGadgetState(#Progress, 100)
    If ExitCode = 0
      SetStatus(Mode + " erfolgreich.")
    Else
      SetStatus(Mode + " fehlgeschlagen (Exit-Code " + Str(ExitCode) + ").")
    EndIf
    ProcedureReturn Output
  EndProcedure

  ; Create a new project through the manager dialogs.
  Procedure NewProject()
    Protected Path.s, Output.s, Entry.s, IconSource.s, Index.i
    Path = SaveFileRequester("Neue Projektkonfiguration", "pwa.config.pwa.json", "PWA-Projekt (*.pwa.json)|*.pwa.json|JSON-Datei (*.json)|*.json", 0)
    If Path = "" : ProcedureReturn : EndIf
    If FileSize(Path) >= 0
      If Not Configuration::IsProjectFile(Path)
        MessageRequester("Neues Projekt", "Die vorhandene Datei ist keine eindeutig erkannte PWA-Projektkonfiguration. Wählen Sie einen neuen Dateinamen.")
        ProcedureReturn
      EndIf
      If MessageRequester("PWA-Projekt ersetzen", "Die vorhandene PWA-Projektdatei darf ersetzt werden?" + #CRLF$ + FileSystem::Absolute(Path), #PB_MessageRequester_YesNo) <> #PB_MessageRequester_Yes
        ProcedureReturn
      EndIf
    EndIf
    Output = PathRequester("SpiderBasic-Exportverzeichnis wählen", "")
    If Output = "" : ProcedureReturn : EndIf
    If Not Configuration::NewProject(Path)
      MessageRequester("SpiderBasic PWA Manager", "Neues Projekt konnte nicht vorbereitet werden.")
      ProcedureReturn
    EndIf
    Configuration::Root = FileSystem::Absolute(Output)
    Configuration::Root = ReplaceString(Configuration::Root, "\", "/")
    If Right(Configuration::Root, 1) <> "/" : Configuration::Root + "/" : EndIf
    Configuration::ProjectDirectory = Configuration::Root
    Entry = "index.html"
    If FileSize(Configuration::Root + Entry) < 0
      Entry = OpenFileRequester("HTML-Einstiegsdatei auswählen", Configuration::Root, "HTML-Datei|*.html", 0)
      If Entry = "" : Entry = "index.html" : Else : Entry = GetFilePart(Entry) : EndIf
    EndIf
    Configuration::Entry = Entry
    ConfigFile = Configuration::ConfigPath
    IconSource = OpenFileRequester("PNG-Iconvorlage auswählen (optional)", "", "PNG-Datei|*.png", 0)
    If IconSource <> ""
      Configuration::IconSource = FileSystem::Absolute(IconSource)
      For Index = 0 To 5
        AddElement(Configuration::GeneratedIcons())
        Configuration::GeneratedIcons() = IconKeys(Index)
      Next
    EndIf
    ShowConfiguration()
    Changed = #True
    If FileSize(Configuration::Root + Entry) >= 0 And SaveProject(ConfigFile)
      SetStatus("Neues Projekt gespeichert: " + ConfigFile)
    Else
      SetStatus("Neues Projekt vorbereitet; noch nicht gespeichert.")
    EndIf
  EndProcedure

  ; Select a custom icon file.
  Procedure BrowseCustomIcon(Index.i)
    Protected Path.s = OpenFileRequester("Eigenes PNG-Icon wählen", Configuration::Root, "PNG-Datei|*.png", 0)
    If Path = "" : ProcedureReturn : EndIf
    If Not RelativeToExport(Path)
      MessageRequester("Icon-Pfad", "Eigene Icons müssen innerhalb des Exportverzeichnisses liegen.")
      ProcedureReturn
    EndIf
    SetGadgetText(IconPathGadgets(Index), GetGadgetText(#ResourceTarget))
    SetGadgetState(IconGenerateGadgets(Index), #False)
    Changed = #True
  EndProcedure

  ; Create the manager window and its controls.
  Procedure.i BuildGUI()
    Protected X.i, Y.i, W.i, H.i, Index.i
    X = 10 : Y = 10
    ButtonGadget(#New, X, Y, 70, 30, "Neu") : X + 75
    ButtonGadget(#Open, X, Y, 80, 30, "Öffnen") : X + 85
    ButtonGadget(#Save, X, Y, 85, 30, "Speichern") : X + 90
    ButtonGadget(#SaveAs, X, Y, 130, 30, "Speichern unter") : X + 135
    ComboBoxGadget(#Recent, X, Y, 330, 30)
    GadgetToolTip(#Recent, "Zuletzt geöffnete Projektkonfigurationen (lokal gespeichert).")
    PanelGadget(#Panel, 10, 50, 1180, 700)
    AddGadgetItem(#Panel, -1, "Allgemein")
    TextGadget(#PB_Any, 25, 30, 120, 25, "App-Name")
    StringGadget(#GeneralName, 150, 28, 430, 28, "")
    TextGadget(#PB_Any, 600, 30, 120, 25, "Kurzname")
    StringGadget(#GeneralShortName, 725, 28, 350, 28, "")
    TextGadget(#PB_Any, 25, 70, 120, 25, "Beschreibung")
    StringGadget(#GeneralDescription, 150, 68, 925, 28, "")
    TextGadget(#PB_Any, 25, 115, 120, 25, "Theme-Farbe")
    StringGadget(#GeneralTheme, 150, 112, 145, 28, "")
    ButtonGadget(#GeneralThemeButton, 300, 112, 100, 28, "Farbe wählen")
    TextGadget(#PB_Any, 420, 115, 140, 25, "Hintergrundfarbe")
    StringGadget(#GeneralBackground, 565, 112, 145, 28, "")
    ButtonGadget(#GeneralBackgroundButton, 715, 112, 100, 28, "Farbe wählen")
    TextGadget(#PB_Any, 830, 115, 85, 25, "App-Version")
    StringGadget(#GeneralVersion, 915, 112, 160, 28, "")
    TextGadget(#PB_Any, 25, 160, 120, 25, "Darstellung")
    ComboBoxGadget(#GeneralDisplay, 150, 157, 250, 28)
    AddGadgetItem(#GeneralDisplay, -1, "Standalone")
    AddGadgetItem(#GeneralDisplay, -1, "Vollbild")
    AddGadgetItem(#GeneralDisplay, -1, "Minimal UI")
    AddGadgetItem(#GeneralDisplay, -1, "Browser")
    SetGadgetState(#GeneralDisplay, 0)
    TextGadget(#PB_Any, 420, 160, 140, 25, "Ausrichtung")
    ComboBoxGadget(#GeneralOrientation, 565, 157, 250, 28)
    AddGadgetItem(#GeneralOrientation, -1, "Beliebig")
    AddGadgetItem(#GeneralOrientation, -1, "Natürlich")
    AddGadgetItem(#GeneralOrientation, -1, "Querformat")
    AddGadgetItem(#GeneralOrientation, -1, "Hochformat")
    AddGadgetItem(#GeneralOrientation, -1, "Querformat primär")
    AddGadgetItem(#GeneralOrientation, -1, "Hochformat primär")
    AddGadgetItem(#GeneralOrientation, -1, "Querformat sekundär")
    AddGadgetItem(#GeneralOrientation, -1, "Hochformat sekundär")
    SetGadgetState(#GeneralOrientation, 0)
    TextGadget(#PB_Any, 25, 210, 120, 25, "SpiderBasic-Projekt")
    StringGadget(#GeneralProjectDir, 150, 207, 820, 28, "")
    ButtonGadget(#GeneralProjectBrowse, 980, 207, 95, 28, "Durchsuchen")
    TextGadget(#PB_Any, 25, 255, 120, 25, "Exportverzeichnis")
    StringGadget(#GeneralOutput, 150, 252, 820, 28, "")
    ButtonGadget(#GeneralOutputBrowse, 980, 252, 95, 28, "Durchsuchen")
    TextGadget(#PB_Any, 25, 300, 120, 25, "HTML-Datei")
    StringGadget(#GeneralHtml, 150, 297, 420, 28, "index.html")
    ButtonGadget(#GeneralHtmlBrowse, 580, 297, 95, 28, "Auswählen")
    TextGadget(#PB_Any, 25, 345, 120, 25, "Start-URL")
    StringGadget(#GeneralStartURL, 150, 342, 420, 28, "")
    TextGadget(#PB_Any, 600, 345, 120, 25, "Scope")
    StringGadget(#GeneralScope, 725, 342, 350, 28, "./")

    AddGadgetItem(#Panel, -1, "Icons")
    ImageGadget(#IconPreview, 25, 45, 320, 320, 0, #PB_Image_Border)
    TextGadget(#IconInfo, 25, 375, 360, 55, "Wähle eine PNG-Vorlage.")
    TextGadget(#PB_Any, 400, 35, 155, 25, "PNG-Vorlage")
    StringGadget(#IconSource, 560, 32, 450, 28, "")
    ButtonGadget(#IconSourceBrowse, 1020, 32, 120, 28, "PNG auswählen")
    TextGadget(#PB_Any, 400, 75, 280, 25, "Sicherheitsabstand (Maskable)")
    TrackBarGadget(#IconMargin, 690, 72, 300, 28, 0, 40)
    StringGadget(#IconMarginValue, 1000, 72, 55, 28, "22", #PB_String_Numeric)
    TextGadget(#PB_Any, 400, 115, 250, 25, "Hintergrund")
    ComboBoxGadget(#IconBackgroundMode, 560, 112, 210, 28)
    AddGadgetItem(#IconBackgroundMode, -1, "Transparent")
    AddGadgetItem(#IconBackgroundMode, -1, "Theme-Farbe")
    AddGadgetItem(#IconBackgroundMode, -1, "Hintergrundfarbe")
    AddGadgetItem(#IconBackgroundMode, -1, "Individuelle Farbe")
    SetGadgetState(#IconBackgroundMode, 1)
    StringGadget(#IconBackgroundColor, 785, 112, 130, 28, "#ffffff")
    ButtonGadget(#IconBackgroundButton, 925, 112, 100, 28, "Farbe wählen")
    CheckBoxGadget(#IconOverwrite, 400, 150, 500, 25, "Vorhandene Icon-Ziele nach Bestätigung ersetzen")
    TextGadget(#PB_Any, 400, 195, 220, 25, "Variante / Zielpfad")
    IconKeys(0) = "icon192" : IconSizes(0) = 192
    IconKeys(1) = "icon512" : IconSizes(1) = 512
    IconKeys(2) = "maskable512" : IconSizes(2) = 512
    IconKeys(3) = "appleTouchIcon" : IconSizes(3) = 180
    IconKeys(4) = "favicon32" : IconSizes(4) = 32
    IconKeys(5) = "favicon16" : IconSizes(5) = 16
    IconGenerateGadgets(0) = #IconGen192 : IconPathGadgets(0) = #IconPath192 : IconBrowseGadgets(0) = #IconBrowse192
    IconGenerateGadgets(1) = #IconGen512 : IconPathGadgets(1) = #IconPath512 : IconBrowseGadgets(1) = #IconBrowse512
    IconGenerateGadgets(2) = #IconGenMaskable : IconPathGadgets(2) = #IconPathMaskable : IconBrowseGadgets(2) = #IconBrowseMaskable
    IconGenerateGadgets(3) = #IconGenApple : IconPathGadgets(3) = #IconPathApple : IconBrowseGadgets(3) = #IconBrowseApple
    IconGenerateGadgets(4) = #IconGenFavicon32 : IconPathGadgets(4) = #IconPathFavicon32 : IconBrowseGadgets(4) = #IconBrowseFavicon32
    IconGenerateGadgets(5) = #IconGenFavicon16 : IconPathGadgets(5) = #IconPathFavicon16 : IconBrowseGadgets(5) = #IconBrowseFavicon16
    For Index = 0 To 5
      Y = 220 + Index * 48
      CheckBoxGadget(IconGenerateGadgets(Index), 400, Y, 135, 25, "Erzeugen " + Str(IconSizes(Index)) + " px")
      StringGadget(IconPathGadgets(Index), 540, Y - 3, 480, 28, "")
      ButtonGadget(IconBrowseGadgets(Index), 1025, Y - 3, 115, 28, "Eigenes PNG")
    Next

    AddGadgetItem(#Panel, -1, "Ressourcen")
    ListIconGadget(#ResourceList, 20, 30, 1115, 460, "Dateiname", 150, #PB_ListIcon_GridLines | #PB_ListIcon_FullRowSelect)
    AddGadgetColumn(#ResourceList, 1, "Quellpfad", 300)
    AddGadgetColumn(#ResourceList, 2, "Relativer Zielpfad", 200)
    AddGadgetColumn(#ResourceList, 3, "Art", 100)
    AddGadgetColumn(#ResourceList, 4, "Größe", 90)
    AddGadgetColumn(#ResourceList, 5, "Offline", 70)
    AddGadgetColumn(#ResourceList, 6, "Status", 150)
    ButtonGadget(#ResourceAddFiles, 20, 505, 150, 30, "Quelldateien hinzufügen")
    ButtonGadget(#ResourceAddDirectory, 180, 505, 165, 30, "Quellverzeichnis")
    ButtonGadget(#ResourceAddExisting, 355, 505, 165, 30, "App-Datei aufnehmen")
    ButtonGadget(#ResourceRemove, 530, 505, 120, 30, "Eintrag entfernen")
    TextGadget(#PB_Any, 20, 555, 150, 25, "Relativer Zielpfad")
    StringGadget(#ResourceTarget, 175, 552, 650, 28, "")
    ButtonGadget(#ResourceApplyTarget, 835, 552, 150, 28, "Ziel übernehmen")
    CheckBoxGadget(#ResourceOffline, 1000, 552, 150, 28, "Offline verfügbar")

    AddGadgetItem(#Panel, -1, "Offline")
    CheckBoxGadget(#OfflineDiscovery, 25, 35, 330, 28, "Automatische Ressourcenerkennung")
    CheckBoxGadget(#OfflineStatic, 25, 75, 330, 28, "Statische HTML/CSS/JavaScript-Analyse")
    CheckBoxGadget(#OfflineFallback, 25, 115, 380, 28, "Navigations-Fallback auf die Einstiegsdatei")
    CheckBoxGadget(#OfflineRuntime, 25, 155, 380, 28, "Begrenzten Runtime-Cache aktivieren")
    TextGadget(#PB_Any, 25, 205, 260, 25, "Zusätzliche Ressourcenverzeichnisse (Komma-getrennt)")
    StringGadget(#OfflineDirectories, 25, 232, 1100, 30, "spiderbasic")
    TextGadget(#PB_Any, 25, 280, 260, 25, "Ausgeschlossene Dateien/Verzeichnisse")
    StringGadget(#OfflineExcluded, 25, 307, 1100, 30, "")
    TextGadget(#PB_Any, 25, 355, 260, 25, "Runtime-Allowlist")
    StringGadget(#OfflineAllowlist, 25, 382, 1100, 30, "")
    TextGadget(#PB_Any, 25, 435, 180, 25, "Max. Cache-Einträge")
    StringGadget(#OfflineMaxEntries, 205, 432, 160, 28, "100", #PB_String_Numeric)
    TextGadget(#PB_Any, 400, 435, 180, 25, "Max. Cache-Größe (Byte)")
    StringGadget(#OfflineMaxBytes, 580, 432, 200, 28, "16777216", #PB_String_Numeric)
    TextGadget(#PB_Any, 25, 485, 1000, 40, "Der Runtime-Cache bleibt standardmäßig deaktiviert und speichert nur explizit erlaubte öffentliche Antworten.")

    AddGadgetItem(#Panel, -1, "Diagnose")
    EditorGadget(#DiagReport, 20, 30, 1115, 530, #PB_Editor_ReadOnly)
    ButtonGadget(#DiagCopy, 20, 575, 130, 30, "Bericht kopieren")
    ButtonGadget(#DiagSave, 160, 575, 140, 30, "Bericht speichern")
    CloseGadgetList()
    ButtonGadget(#Validate, 15, 765, 120, 34, "Prüfen")
    ButtonGadget(#Diagnose, 145, 765, 130, 34, "Diagnose")
    ButtonGadget(#DryRun, 285, 765, 130, 34, "Dry-Run")
    ButtonGadget(#OpenExplorer, 425, 765, 170, 34, "Export öffnen")
    ButtonGadget(#OpenManifest, 605, 765, 170, 34, "Manifest öffnen")
    ProgressBarGadget(#Progress, 790, 770, 150, 24, 0, 100)
    ButtonGadget(#Build, 950, 760, 200, 44, "PWA erstellen")
    TextGadget(#Status, 15, 815, 1140, 24, "Bereit — SpiderBasic PWA Manager 1.0.0")
    LoadRecent()
    ProcedureReturn #True
  EndProcedure

  ; Confirm how unsaved project changes should be handled.
  Procedure.i ConfirmDiscard()
    Protected Answer.i
    If Not Changed
      ProcedureReturn #True
    EndIf
    Answer = MessageRequester("Projekt geändert", "Änderungen speichern?", #PB_MessageRequester_YesNoCancel)
    If Answer = #PB_MessageRequester_Cancel
      ProcedureReturn #False
    ElseIf Answer = #PB_MessageRequester_Yes
      ProcedureReturn SaveProject("")
    EndIf
    ProcedureReturn #True
  EndProcedure

  ; ===== Public Procedures =====

  ; Run the manager event loop.
  Procedure.i Run()
    Protected Event.i, Gadget.i, Path.s, Output.s, Target.s, Source.s, Raw.s, Index.i, Selected.i, Result.s
    Protected Color.l, ProgramPath.s, Mode.s
    OpenWindow(#Window, 0, 0, 1200, 850, "SpiderBasic PWA Manager 1.0.0", #PB_Window_SystemMenu | #PB_Window_SizeGadget | #PB_Window_MinimizeGadget | #PB_Window_MaximizeGadget | #PB_Window_ScreenCentered)
    BuildGUI()
    If CountProgramParameters() > 0
      LoadProject(ProgramParameter(0))
    EndIf
    Repeat
      Event = WaitWindowEvent()
      Gadget = EventGadget()
      Select Event
        Case #PB_Event_CloseWindow
          If ConfirmDiscard()
            Break
          EndIf
        Case #PB_Event_Gadget
          Select Gadget
            Case #New
              If ConfirmDiscard() : NewProject() : EndIf
            Case #Open
              If ConfirmDiscard()
                Path = OpenFileRequester("PWA-Konfiguration öffnen", ConfigFile, "JSON-Datei|*.json", 0)
                If Path <> "" : LoadProject(Path) : EndIf
              EndIf
            Case #Save
              SaveProject("")
            Case #SaveAs
              Path = SaveFileRequester("PWA-Konfiguration speichern unter", ConfigFile, "PWA-Projekt (*.pwa.json)|*.pwa.json|JSON-Datei (*.json)|*.json", 0)
              If Path <> "" : SaveProject(Path) : EndIf
            Case #Recent
              Path = GetGadgetText(#Recent)
              If Path <> "" And ConfirmDiscard() : LoadProject(Path) : EndIf
            Case #GeneralProjectBrowse
              Path = PathRequester("SpiderBasic-Projektverzeichnis wählen", GetGadgetText(#GeneralProjectDir))
              If Path <> "" : SetGadgetText(#GeneralProjectDir, Path) : Changed = #True : EndIf
            Case #GeneralOutputBrowse
              Path = PathRequester("Exportverzeichnis wählen", GetGadgetText(#GeneralOutput))
              If Path <> "" : SetGadgetText(#GeneralOutput, Path) : Changed = #True : EndIf
            Case #GeneralHtmlBrowse
              Path = OpenFileRequester("HTML-Einstiegsdatei wählen", GetGadgetText(#GeneralOutput), "HTML-Datei|*.html", 0)
              If Path <> "" And FileSystem::SafePath(Path)
                If Left(LCase(Path), Len(LCase(GetGadgetText(#GeneralOutput)))) = LCase(GetGadgetText(#GeneralOutput))
                  SetGadgetText(#GeneralHtml, GetFilePart(Path))
                  Changed = #True
                Else
                  MessageRequester("HTML-Datei", "Die Einstiegsdatei muss direkt im Exportverzeichnis liegen.")
                EndIf
              EndIf
            Case #GeneralThemeButton, #GeneralBackgroundButton
              If Gadget = #GeneralThemeButton
                Color = ColorRequester(TextColor(GetGadgetText(#GeneralTheme)))
                If Color <> -1 : SetGadgetText(#GeneralTheme, ColorText(Color)) : EndIf
              Else
                Color = ColorRequester(TextColor(GetGadgetText(#GeneralBackground)))
                If Color <> -1 : SetGadgetText(#GeneralBackground, ColorText(Color)) : EndIf
              EndIf
              Changed = #True
            Case #IconSourceBrowse
              Path = OpenFileRequester("PNG-Iconvorlage wählen", GetGadgetText(#IconSource), "PNG-Datei|*.png", 0)
              If Path <> "" : SetGadgetText(#IconSource, Path) : Changed = #True : RefreshIconPreview() : EndIf
            Case #IconMargin
              SetGadgetText(#IconMarginValue, Str(GetGadgetState(#IconMargin)))
              Changed = #True : RefreshIconPreview()
            Case #IconMarginValue
              SetGadgetState(#IconMargin, Val(GetGadgetText(#IconMarginValue)))
              Changed = #True : RefreshIconPreview()
            Case #IconBackgroundMode, #IconBackgroundButton
              If Gadget = #IconBackgroundButton
                Color = ColorRequester(TextColor(GetGadgetText(#IconBackgroundColor)))
                If Color <> -1 : SetGadgetText(#IconBackgroundColor, ColorText(Color)) : EndIf
              EndIf
              Changed = #True : RefreshIconPreview()
            Case #IconOverwrite
              Changed = #True
            Case #IconGen192, #IconGen512, #IconGenMaskable, #IconGenApple, #IconGenFavicon32, #IconGenFavicon16
              Changed = #True : RefreshIconPreview()
            Case #IconBrowse192, #IconBrowse512, #IconBrowseMaskable, #IconBrowseApple, #IconBrowseFavicon32, #IconBrowseFavicon16
              For Index = 0 To 5
                If IconBrowseGadgets(Index) = Gadget
                  BrowseCustomIcon(Index)
                  Break
                EndIf
              Next
            Case #ResourceAddFiles
              Raw = OpenFileRequester("Quelldateien hinzufügen", "", "Alle Dateien|*.*", 0, #PB_Requester_MultiSelection)
              DeferRefresh = #True
              While Raw <> ""
                AddManaged(Raw, "assets/" + GetFilePart(Raw), #True)
                Raw = NextSelectedFilename()
              Wend
              DeferRefresh = #False
              SortStructuredList(Configuration::Managed(), #PB_Sort_Ascending, OffsetOf(Configuration::ManagedResource\Target), #PB_String)
              RefreshResources()
            Case #ResourceAddDirectory
              Path = PathRequester("Quellverzeichnis hinzufügen", "")
              If Right(Path, 1) = "/" Or Right(Path, 1) = "\" : Path = Left(Path, Len(Path) - 1) : EndIf
              If Path <> ""
                DeferRefresh = #True
                ImportCount = 0
                AddDirectoryRecursive(Path, GetFilePart(Path), 0)
                DeferRefresh = #False
                SortStructuredList(Configuration::Managed(), #PB_Sort_Ascending, OffsetOf(Configuration::ManagedResource\Target), #PB_String)
                RefreshResources()
              EndIf
            Case #ResourceAddExisting
              Path = OpenFileRequester("Vorhandene App-Datei aufnehmen", GetGadgetText(#GeneralOutput), "Alle Dateien|*.*", 0)
              If Path <> ""
                If RelativeToExport(Path)
                  Target = GetGadgetText(#ResourceTarget)
                  AddManaged("", Target, #True)
                Else
                  MessageRequester("Datei auswählen", "Wähle eine vorhandene Datei innerhalb des Exportverzeichnisses.")
                EndIf
              EndIf
            Case #ResourceRemove
              Selected = GetGadgetState(#ResourceList)
              If Selected >= 0 And SelectElement(Configuration::Managed(), Selected)
                Target = Configuration::Managed()\Target
                DeleteElement(Configuration::Managed())
                ForEach Configuration::Resources()
                  If LCase(Configuration::Resources()) = LCase(Target)
                    DeleteElement(Configuration::Resources())
                    Break
                  EndIf
                Next
                RefreshResources() : Changed = #True
              EndIf
            Case #ResourceList
              Selected = GetGadgetState(#ResourceList)
              If Selected >= 0 And SelectElement(Configuration::Managed(), Selected)
                SetGadgetText(#ResourceTarget, Configuration::Managed()\Target)
                SetGadgetState(#ResourceOffline, Configuration::Managed()\Offline)
              EndIf
            Case #ResourceOffline
              Selected = GetGadgetState(#ResourceList)
              If Selected >= 0 And SelectElement(Configuration::Managed(), Selected)
                Configuration::Managed()\Offline = GetGadgetState(#ResourceOffline)
                RefreshResources() : Changed = #True
              EndIf
            Case #ResourceApplyTarget
              Selected = GetGadgetState(#ResourceList)
              Target = FileSystem::Relative(GetGadgetText(#ResourceTarget))
              If Selected >= 0 And Target <> "" And SelectElement(Configuration::Managed(), Selected)
                Source = Configuration::Managed()\Target
                If LCase(Source) <> LCase(Target)
                  Configuration::Managed()\Target = Target
                  Configuration::Managed()\Overwrite = #False
                  ForEach Configuration::Resources()
                    If LCase(Configuration::Resources()) = LCase(Source)
                      DeleteElement(Configuration::Resources())
                      Break
                    EndIf
                  Next
                EndIf
                SortStructuredList(Configuration::Managed(), #PB_Sort_Ascending, OffsetOf(Configuration::ManagedResource\Target), #PB_String)
                RefreshResources() : Changed = #True
              Else
                MessageRequester("Zielpfad", "Der relative Zielpfad ist ungültig.")
              EndIf
            Case #OfflineDiscovery, #OfflineStatic, #OfflineFallback, #OfflineRuntime, #GeneralDisplay, #GeneralOrientation
              Changed = #True
            Case #DiagCopy
              SetClipboardText(ReportText)
              SetStatus("Diagnosebericht in die Zwischenablage kopiert.")
            Case #DiagSave
              Path = SaveFileRequester("Diagnosebericht speichern", "pwa-report.json", "JSON-Datei|*.json", 0)
              If Path <> "" And FileSystem::WriteUTF8(Path, ReportText)
                SetStatus("Diagnosebericht gespeichert.")
              EndIf
            Case #Validate
              RunBuilder("--validate")
            Case #Diagnose
              SetGadgetState(#Panel, 4)
              RunBuilder("--diagnose")
            Case #DryRun
              RunBuilder("--build", #True)
            Case #Build
              SetGadgetState(#Panel, 4)
              RunBuilder("--build")
            Case #OpenExplorer
              Output = FileSystem::Absolute(GetGadgetText(#GeneralOutput))
              If FileSize(Output) = -2 : OpenDefault(Output) : EndIf
            Case #OpenManifest
              Output = FileSystem::Absolute(GetGadgetText(#GeneralOutput)) + "/manifest.webmanifest"
              If FileSize(Output) >= 0 : OpenDefault(Output) : EndIf
          EndSelect
          If Gadget = #GeneralName Or Gadget = #GeneralShortName Or Gadget = #GeneralDescription Or Gadget = #GeneralVersion Or Gadget = #GeneralTheme Or Gadget = #GeneralBackground Or Gadget = #GeneralStartURL Or Gadget = #GeneralScope Or Gadget = #GeneralProjectDir Or Gadget = #GeneralOutput Or Gadget = #GeneralHtml Or Gadget = #OfflineDirectories Or Gadget = #OfflineExcluded Or Gadget = #OfflineAllowlist Or Gadget = #OfflineMaxEntries Or Gadget = #OfflineMaxBytes Or Gadget = #IconPath192 Or Gadget = #IconPath512 Or Gadget = #IconPathMaskable Or Gadget = #IconPathApple Or Gadget = #IconPathFavicon32 Or Gadget = #IconPathFavicon16 Or Gadget = #IconSource Or Gadget = #IconBackgroundColor
            Changed = #True
          EndIf
      EndSelect
    ForEver
    If PreviewImage : FreeImage(PreviewImage) : EndIf
    CloseWindow(#Window)
    ProcedureReturn 0
  EndProcedure
EndModule

; Start the manager event loop.
End PWA_Manager::Run()

; IDE Options = PureBasic 6.41 (Windows - x64)
; CursorPosition = 958
; FirstLine = 950
; Folding = ------
; Optimizer
; EnableXP
; DPIAware
; Executable = PWA-Manager.exe