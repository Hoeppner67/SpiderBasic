; PWA-Core.pbi
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; Shared implementation for the CLI builder and graphical manager.
EnableExplicit

CompilerIf #PB_Compiler_OS = #PB_OS_Linux
  ImportC "libc.so.6"
    PWA_ReadLink(*Path, *Buffer, BufferSize.i) As "readlink"
    PWA_RemoveDirectory(*Path) As "rmdir"
    PWA_Write(FileDescriptor.i, *Buffer, BufferSize.i) As "write"
    PWA_Open(*Path, Flags.i, Mode.i) As "open"
    PWA_Flock(FileDescriptor.i, Operation.i) As "flock"
    PWA_Close(FileDescriptor.i) As "close"
    PWA_Rename(*Source, *Target) As "rename"
    PWA_Link(*Source, *Target) As "link"
    PWA_Lstat(*Path, *Buffer) As "lstat"
    PWA_Unlink(*Path) As "unlink"
  EndImport
CompilerElseIf #PB_Compiler_OS = #PB_OS_MacOS
  ImportC "/usr/lib/libSystem.B.dylib"
    PWA_ReadLink(*Path, *Buffer, BufferSize.i) As "readlink"
    PWA_RemoveDirectory(*Path) As "rmdir"
    PWA_Write(FileDescriptor.i, *Buffer, BufferSize.i) As "write"
    PWA_Open(*Path, Flags.i, Mode.i) As "open"
    PWA_Flock(FileDescriptor.i, Operation.i) As "flock"
    PWA_Close(FileDescriptor.i) As "close"
    PWA_Rename(*Source, *Target) As "rename"
    PWA_Link(*Source, *Target) As "link"
    PWA_Lstat(*Path, *Buffer) As "lstat"
    PWA_Unlink(*Path) As "unlink"
  EndImport
CompilerEndIf

; Public diagnostics interface.
; Diagnostics module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; Diagnostics - Report and retain diagnostic messages.
; ===== Command Reference =====
;
; --- Diagnostics ---
; Diagnostics::Error() - Report an error and retain the diagnostic message.
; Diagnostics::Info()  - Write an informational diagnostic message.
;
DeclareModule Diagnostics
  Global LastMessage.s
  Declare Error(Message.s)
  Declare Info(Message.s)
EndDeclareModule

; Public filesystem and path interface.
; FileSystem module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; FileSystem - Validate paths and read or write UTF-8 files.
; ===== Command Reference =====
;
; --- Path Validation ---
; FileSystem::Absolute()   - Resolve a path to its absolute native form.
; FileSystem::SafePath()   - Check an existing path for unsafe filesystem components.
; FileSystem::SafeTarget() - Check whether an output target can be accessed safely.
; FileSystem::Relative()   - Validate and normalize a relative resource path.
; FileSystem::ReplaceFile() - Atomically replace one file with another.
;
; --- UTF-8 Files ---
; FileSystem::ReadUTF8()   - Read a UTF-8 text file.
; FileSystem::WriteUTF8()  - Write UTF-8 text and verify the resulting file size.
;
DeclareModule FileSystem
  Declare.s Absolute(Path.s)
  Declare.i SafePath(Path.s)
  Declare.i SafeTarget(Path.s)
  Declare.s Relative(Path.s)
  Declare.i ReplaceFile(Source.s, Target.s, ReplaceExisting.i = #True)
  Declare.i ReadUTF8(Path.s, *Text.String)
  Declare.i WriteUTF8(Path.s, Text.s, WriteBOM.i = #False)
  Declare.i WriteExclusiveUTF8(Path.s, Text.s, WriteBOM.i = #False)
EndDeclareModule

; Public project configuration interface.
; Configuration module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; Configuration - Load, validate, and save project configuration.
; ===== Command Reference =====
;
; --- Project Configuration ---
; Configuration::Load()                 - Load and validate project settings and overrides.
; Configuration::IsHexColor()           - Validate a hexadecimal RGB color.
; Configuration::Save()                 - Serialize and save the project configuration.
; Configuration::NewProject()           - Initialize a new project.
; Configuration::CopyJSONValue()        - Recursively copy a JSON value.
;
; --- Resources and Exclusions ---
; Configuration::AddResource()          - Add a manually specified cache resource.
; Configuration::AddResourceFrom()      - Register a resource with its discovery origin.
; Configuration::AddExcluded()          - Register a resource exclusion.
; Configuration::IsGeneratedIcon()      - Check whether the icon key is generated.
; Configuration::FindManaged()          - Find a managed resource by target path.
; Configuration::ManagedSource()        - Return the source path of a managed resource.
; Configuration::ManagedSize()          - Determine the size of a managed resource.
; Configuration::IsExcluded()           - Check whether a path matches an exclusion.
;
; --- Cache Settings Serialization ---
; Configuration::ExcludedJSON()         - Serialize resource exclusions as JSON.
; Configuration::RuntimeAllowlistJSON() - Serialize the runtime cache allowlist.
; Configuration::CacheSettingsJSON()    - Serialize cache settings.
;
DeclareModule Configuration
  ; Source and target metadata retained for each managed resource.
  Structure ManagedResource
    Source.s
    Target.s
    Offline.i
    Overwrite.i
    ExtraJSON.s
  EndStructure
  Structure ResourceRequest
    Path.s
    URL.s
  EndStructure
  Global Root.s, Entry.s, Name.s, ShortName.s, Description.s, AppVersion.s, Theme.s, Background.s, Icon192.s, Icon512.s
  Global IconMaskable512.s, AppleTouchIcon.s, Favicon32.s, Favicon16.s
  Global Display.s, Orientation.s, StartURL.s, Scope.s
  Global IconSource.s, IconMargin.i, IconBackgroundMode.s, IconBackground.s, IconOverwrite.i
  Global ConfigPath.s, OutputConfig.s, ConfigData.i, ProjectDirectory.s
  Global DiscoveryEnabled.i, StaticAnalysis.i, RuntimeCacheEnabled.i, RuntimeCacheMaxEntries.i, NavigationFallback.i
  Global RuntimeCacheMaxBytes.q
  Global NewList Resources.s()
  Global NewList ResourceRequests.ResourceRequest()
  Global NewList Excluded.s()
  Global NewList Directories.s()
  Global NewList RuntimeAllowlist.s()
  Global NewList Managed.ManagedResource()
  Global NewList GeneratedIcons.s()
  Global NewList MissingResources.s()
  Global NewList ExternalOrigins.s()
  Global NewList DiscoveryWarnings.s()
  Global NewMap ResourceOrigins.s()
  Declare.i Load(Path.s, OutputOverride.s, HtmlOverride.s)
  Declare.i IsHexColor(Value.s)
  Declare.i Save(Path.s)
  Declare.i NewProject(Path.s)
  Declare.i IsProjectFile(Path.s)
  Declare.i CopyJSONValue(Source.i, Destination.i)
  Declare.i AddResource(Path.s)
  Declare.i AddResourceFrom(Path.s, Source.s, MissingAllowed.i)
  Declare.i AddExcluded(Path.s)
  Declare.i IsGeneratedIcon(Key.s)
  Declare.i FindManaged(Path.s)
  Declare.s ManagedSource(Path.s)
  Declare.i ManagedSize(Path.s)
  Declare.i IsExcluded(Path.s)
  Declare.s ExcludedJSON()
  Declare.s RuntimeAllowlistJSON()
  Declare.s CacheSettingsJSON()
EndDeclareModule

; Public HTML integration interface.
; HTMLIntegration module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; HTMLIntegration - Prepare PWA references in the HTML entry point.
; ===== Command Reference =====
;
; --- Public Commands ---
; HTMLIntegration::Prepare() - Prepare the HTML integration block.
;
DeclareModule HTMLIntegration
  Declare.i Prepare(*Text.String)
EndDeclareModule

; Public resource discovery interface.
; ResourceDiscovery module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; ResourceDiscovery - Find and report resources needed by the application.
; ===== Command Reference =====
;
; --- Public Commands ---
; ResourceDiscovery::Collect()    - Collect the resources required by the build.
; ResourceDiscovery::ReportJSON() - Serialize the resource discovery report.
; ResourceDiscovery::HasMissing() - Check whether required resources are missing.
;
DeclareModule ResourceDiscovery
  Declare.i Collect(HTML.s)
  Declare.s ReportJSON()
  Declare.i HasMissing()
EndDeclareModule

; Public web manifest interface.
; Manifest module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; Manifest - Create the web application manifest.
; ===== Command Reference =====
;
; --- Public Commands ---
; Manifest::Create() - Generate the web app manifest.
;
DeclareModule Manifest
  Declare.s Create()
EndDeclareModule

; Public resource hashing interface.
; ResourceHash module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; ResourceHash - Version application resources for the precache.
; ===== Command Reference =====
;
; --- Public Commands ---
; ResourceHash::Calculate()    - Calculate the cache version from build inputs.
; ResourceHash::FileListJSON() - Serialize the precache file list.
;
DeclareModule ResourceHash
  Declare.s Calculate(HTML.s, Manifest.s, Bootstrap.s, WorkerTemplate.s)
  Declare.s FileListJSON()
EndDeclareModule

; Public service worker generation interface.
; ServiceWorker module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; ServiceWorker - Create the worker and registration scripts.
; ===== Command Reference =====
;
; --- Public Commands ---
; ServiceWorker::Bootstrap() - Generate the registration script from its template.
; ServiceWorker::Worker()    - Generate the versioned service worker.
; ServiceWorker::Template()  - Read the embedded service worker template.
;
DeclareModule ServiceWorker
  Declare.s Bootstrap()
  Declare.s Worker(Version.s, Files.s)
  Declare.s Template()
EndDeclareModule

; Public managed assets interface.
; Assets module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; Assets - Plan and transactionally apply managed resources.
; ===== Command Reference =====
;
; --- Asset Planning and Publication ---
; Assets::Plan()      - Prepare the managed asset output plan.
; Assets::Apply()     - Apply the planned asset changes.
; Assets::Rollback()  - Restore assets after a failed operation.
; Assets::Commit()    - Finalize the asset transaction.
;
; --- Planned Asset Queries and Cleanup ---
; Assets::IsPlanned() - Check whether an asset output is planned.
; Assets::SourceFor() - Resolve the source of a planned resource.
; Assets::SizeFor()   - Determine the size of a planned resource.
; Assets::Cleanup()   - Remove temporary asset files.
;
DeclareModule Assets
  Declare.i Plan()
  Declare.i Apply()
  Declare.i Rollback()
  Declare.i Commit()
  Declare.i IsPlanned(Path.s)
  Declare.s SourceFor(Path.s)
  Declare.q SizeFor(Path.s)
  Declare.i Cleanup()
EndDeclareModule

; Public icon generation interface.
; IconGenerator module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; IconGenerator - Generate PNG icons and detect transparency.
; ===== Command Reference =====
;
; --- Public Commands ---
; IconGenerator::Generate()        - Generate a scaled PNG icon using the configured background and margin.
; IconGenerator::HasTransparency() - Inspect an image for transparent pixels.
;
DeclareModule IconGenerator
  Declare.i Generate(Source.s, Destination.s, Size.i, MarginPercent.i, BackgroundMode.s, BackgroundColor.s, Maskable.i)
  Declare.i HasTransparency(Path.s)
EndDeclareModule

; Public build locking interface.
; BuildLock module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; BuildLock - Prevent concurrent builds of the same target.
; ===== Command Reference =====
;
; --- Public Commands ---
; BuildLock::Acquire() - Acquire the build lock.
; BuildLock::Release() - Release the build lock.
;
DeclareModule BuildLock
  Declare.i Acquire()
  Declare.i Release()
EndDeclareModule

; Public command-line interface.
; CLI module
; Copyright (c) 2026 Thorsten Hoeppner
; SpiderBasic Module License (SBML) 1.0
; SPDX-License-Identifier: LicenseRef-SBML-1.0
; Commercial and non-commercial use permitted; standalone resale prohibited.
; See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

; CLI - Parse commands and execute the builder workflow.
; ===== Command Reference =====
;
; --- Public Commands ---
; CLI::Run() - Parse CLI arguments and execute the requested build operation.
;
DeclareModule CLI
  Declare.i Run()
EndDeclareModule

; Report errors and operational messages.
Module Diagnostics
  ; ===== Public Procedures =====

  ; Report an error and retain the diagnostic message.
  Procedure Error(Message.s)
    Protected Text.s = "Fehler: " + Message + #CRLF$
    Protected Size.i = StringByteLength(Text, #PB_UTF8)
    Protected *Buffer = AllocateMemory(Size + 1)
    Protected Written.l
    LastMessage = Message
    If *Buffer
      PokeS(*Buffer, Text, -1, #PB_UTF8)
      CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      WriteFile_(GetStdHandle_(-12), *Buffer, Size, @Written, 0)
      CompilerElse
      PWA_Write(2, *Buffer, Size)
      CompilerEndIf
      FreeMemory(*Buffer)
    EndIf
  EndProcedure

  ; Write an informational diagnostic message.
  Procedure Info(Message.s)
    PrintN(Message)
  EndProcedure
EndModule

; Validate paths and manage filesystem operations.
Module FileSystem
  ; ===== Public Procedures =====

  ; Resolve a path to an absolute native path.
  Procedure.s Absolute(Path.s)
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
    Protected Result.s = Space(32767)
    Protected Length.i = GetFullPathName_(Path, 32767, @Result, 0)
    If Length = 0 Or Length >= 32767
      ProcedureReturn ""
    EndIf
    ProcedureReturn Left(Result, Length)
    CompilerElse
    Protected Result.s, Part.s, Index.i
    Protected NewList Parts.s()
    Path = ReplaceString(Path, "\", "/")
    If Left(Path, 1) <> "/"
      Path = GetCurrentDirectory() + "/" + Path
    EndIf
    For Index = 1 To CountString(Path, "/") + 1
      Part = StringField(Path, Index, "/")
      If Part = "" Or Part = "."
        Continue
      EndIf
      If Part = ".."
        If ListSize(Parts())
          LastElement(Parts())
          DeleteElement(Parts())
        EndIf
      Else
        AddElement(Parts())
        Parts() = Part
      EndIf
    Next
    Result = "/"
    ForEach Parts()
      If Result <> "/"
        Result + "/"
      EndIf
      Result + Parts()
    Next
    ProcedureReturn Result
    CompilerEndIf
  EndProcedure

  ; Check an existing path for unsafe filesystem components.
  Procedure.i SafePath(Path.s)
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
    Protected Full.s = Absolute(Path), Current.s, Part.s, Rest.s
    Protected Index.i, Attributes.l
    If Len(Full) < 3 Or Mid(Full, 2, 2) <> ":\"
      ProcedureReturn #False
    EndIf
    Current = Left(Full, 3)
    ; Reject reparse points in every existing component, including the root.
    Attributes = GetFileAttributes_(Current)
    If Attributes = -1 Or Attributes & $400
      ProcedureReturn #False
    EndIf
    Rest = Mid(Full, 4)
    For Index = 1 To CountString(Rest, "\") + 1
      Part = StringField(Rest, Index, "\")
      If Part = ""
        Continue
      EndIf
      If Right(Current, 1) <> "\"
        Current + "\"
      EndIf
      Current + Part
      Attributes = GetFileAttributes_(Current)
      If Attributes = -1 Or Attributes & $400
        ProcedureReturn #False
      EndIf
    Next
    ProcedureReturn #True
    CompilerElse
    Protected Full.s = Absolute(Path), Current.s = "/", Part.s, Rest.s, Index.i
    Protected *PathBytes, *LinkBuffer, PathBytes.i
    If Full = "" Or Left(Full, 1) <> "/" Or FileSize(Full) = -1
      ProcedureReturn #False
    EndIf
    Rest = Mid(Full, 2)
    For Index = 1 To CountString(Rest, "/") + 1
      Part = StringField(Rest, Index, "/")
      If Part = ""
        Continue
      EndIf
      If Current <> "/"
        Current + "/"
      EndIf
      Current + Part
      PathBytes = StringByteLength(Current, #PB_UTF8) + 1
      *PathBytes = AllocateMemory(PathBytes)
      *LinkBuffer = AllocateMemory(4096)
      If Not *PathBytes Or Not *LinkBuffer
        If *PathBytes : FreeMemory(*PathBytes) : EndIf
        If *LinkBuffer : FreeMemory(*LinkBuffer) : EndIf
        ProcedureReturn #False
      EndIf
      PokeS(*PathBytes, Current, -1, #PB_UTF8)
      If PWA_ReadLink(*PathBytes, *LinkBuffer, 4096) >= 0
        FreeMemory(*PathBytes)
        FreeMemory(*LinkBuffer)
        ProcedureReturn #False
      EndIf
      FreeMemory(*PathBytes)
      FreeMemory(*LinkBuffer)
    Next
    ProcedureReturn #True
    CompilerEndIf
  EndProcedure

  ; Check whether an output target can be accessed safely.
  Procedure.i SafeTarget(Path.s)
    Protected Full.s = Absolute(Path), Parent.s, Attributes.l
    If Full = ""
      ProcedureReturn #False
    EndIf
    If FileSize(Full) >= 0
      ProcedureReturn SafePath(Full)
    EndIf
    If FileSize(Full) = -2
      ProcedureReturn #False
    EndIf
    Parent = GetPathPart(Full)
    While Parent <> ""
      If Right(Parent, 1) = "/"
        Parent = Left(Parent, Len(Parent) - 1)
      EndIf
      If Parent = ""
        ProcedureReturn #False
      EndIf
      CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      Attributes = GetFileAttributes_(Parent)
      If Attributes <> -1
        If (Attributes & $10) = 0 Or (Attributes & $400) <> 0
          ProcedureReturn #False
        EndIf
        ProcedureReturn SafePath(Parent)
      EndIf
      CompilerElse
      If FileSize(Parent) = -2
        ProcedureReturn SafePath(Parent)
      EndIf
      CompilerEndIf
      Parent = GetPathPart(Left(Parent, Len(Parent) - 1))
    Wend
    ProcedureReturn #False
  EndProcedure

  ; Validate and normalize a relative resource path.
  Procedure.s Relative(Path.s)
    Protected Part.s, Base.s, Index.i
    Path = ReplaceString(Path, "\", "/")
    If Path = "" Or Left(Path, 1) = "/" Or Right(Path, 1) = "/"
      ProcedureReturn ""
    EndIf
    If FindString(Path, ":") Or FindString(Path, "?") Or FindString(Path, "#") Or FindString(Path, "%") Or FindString(Path, "*") Or FindString(Path, Chr(34)) Or FindString(Path, "<") Or FindString(Path, ">") Or FindString(Path, "|")
      ProcedureReturn ""
    EndIf
    For Index = 1 To CountString(Path, "/") + 1
      Part = StringField(Path, Index, "/")
      If Part = "" Or Part = "." Or Part = ".." Or Right(Part, 1) = "." Or Right(Part, 1) = " "
        ProcedureReturn ""
      EndIf
      If FindString(Part, Chr(10)) Or FindString(Part, Chr(13))
        ProcedureReturn ""
      EndIf
      CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      Base = UCase(StringField(Part, 1, "."))
      If Base = "CON" Or Base = "PRN" Or Base = "AUX" Or Base = "NUL" Or Base = "CLOCK$"
        ProcedureReturn ""
      EndIf
      If Len(Base) = 4 And (Left(Base, 3) = "COM" Or Left(Base, 3) = "LPT") And Mid(Base, 4, 1) >= "1" And Mid(Base, 4, 1) <= "9"
        ProcedureReturn ""
      EndIf
      CompilerEndIf
    Next
    ProcedureReturn Path
  EndProcedure

  ; Replace a file atomically on the same filesystem.
  Procedure.i ReplaceFile(Source.s, Target.s, ReplaceExisting.i = #True)
    Protected *SourceBytes, *TargetBytes, Result.i
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      If ReplaceExisting
        ProcedureReturn Bool(MoveFileEx_(Source, Target, $1 | $8))
      EndIf
      ProcedureReturn Bool(MoveFileEx_(Source, Target, $8))
    CompilerElse
      *SourceBytes = AllocateMemory(StringByteLength(Source, #PB_UTF8) + 1)
      *TargetBytes = AllocateMemory(StringByteLength(Target, #PB_UTF8) + 1)
      If Not *SourceBytes Or Not *TargetBytes
        If *SourceBytes : FreeMemory(*SourceBytes) : EndIf
        If *TargetBytes : FreeMemory(*TargetBytes) : EndIf
        ProcedureReturn #False
      EndIf
      PokeS(*SourceBytes, Source, -1, #PB_UTF8)
      PokeS(*TargetBytes, Target, -1, #PB_UTF8)
      If ReplaceExisting
        Result = PWA_Rename(*SourceBytes, *TargetBytes)
      Else
        Result = PWA_Link(*SourceBytes, *TargetBytes)
        If Result = 0
          DeleteFile(Source)
        EndIf
      EndIf
      FreeMemory(*SourceBytes)
      FreeMemory(*TargetBytes)
      ProcedureReturn Bool(Result = 0)
    CompilerEndIf
  EndProcedure

  ; Validate UTF-8 bytes without platform conversion APIs.
  Procedure.i ValidUTF8(*Buffer, Size.q, Start.q)
    Protected Position.q = Start
    Protected First.i, Second.i, Third.i, Fourth.i
    While Position < Size
      First = PeekA(*Buffer + Position) & $FF
      If First = 0
        ProcedureReturn #False
      ElseIf First < $80
        Position + 1
      ElseIf First >= $C2 And First <= $DF
        If Position + 1 >= Size
          ProcedureReturn #False
        EndIf
        Second = PeekA(*Buffer + Position + 1) & $FF
        If Second < $80 Or Second > $BF
          ProcedureReturn #False
        EndIf
        Position + 2
      ElseIf First >= $E0 And First <= $EF
        If Position + 2 >= Size
          ProcedureReturn #False
        EndIf
        Second = PeekA(*Buffer + Position + 1) & $FF
        Third = PeekA(*Buffer + Position + 2) & $FF
        If Second < $80 Or Second > $BF Or Third < $80 Or Third > $BF
          ProcedureReturn #False
        EndIf
        If (First = $E0 And Second < $A0) Or (First = $ED And Second >= $A0)
          ProcedureReturn #False
        EndIf
        Position + 3
      ElseIf First >= $F0 And First <= $F4
        If Position + 3 >= Size
          ProcedureReturn #False
        EndIf
        Second = PeekA(*Buffer + Position + 1) & $FF
        Third = PeekA(*Buffer + Position + 2) & $FF
        Fourth = PeekA(*Buffer + Position + 3) & $FF
        If Second < $80 Or Second > $BF Or Third < $80 Or Third > $BF Or Fourth < $80 Or Fourth > $BF
          ProcedureReturn #False
        EndIf
        If (First = $F0 And Second < $90) Or (First = $F4 And Second > $8F)
          ProcedureReturn #False
        EndIf
        Position + 4
      Else
        ProcedureReturn #False
      EndIf
    Wend
    ProcedureReturn #True
  EndProcedure

  ; Read a UTF-8 text file.
  Procedure.i ReadUTF8(Path.s, *Text.String)
    Protected File.i, Size.q, *Buffer, BytesRead.i, Offset.i, DataOffset.i
    Size = FileSize(Path)
    If Size < 0 Or Size > 16777216 Or Not SafePath(Path)
      ProcedureReturn #False
    EndIf
    File = ReadFile(#PB_Any, Path)
    If Not File
      ProcedureReturn #False
    EndIf
    *Buffer = AllocateMemory(Size + 1)
    If Not *Buffer
      CloseFile(File)
      ProcedureReturn #False
    EndIf
    BytesRead = ReadData(File, *Buffer, Size)
    CloseFile(File)
    If BytesRead = Size And Size >= 3 And PeekA(*Buffer) & $FF = $EF And PeekA(*Buffer + 1) & $FF = $BB And PeekA(*Buffer + 2) & $FF = $BF
      DataOffset = 3
    EndIf
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
    If BytesRead <> Size Or (Size > DataOffset And MultiByteToWideChar_(65001, 8, *Buffer + DataOffset, Size - DataOffset, 0, 0) = 0)
    CompilerElse
    If BytesRead <> Size Or Not ValidUTF8(*Buffer, Size, DataOffset)
    CompilerEndIf
      FreeMemory(*Buffer)
      ProcedureReturn #False
    EndIf
    For Offset = 0 To Size - 1
      If PeekA(*Buffer + Offset) = 0
        FreeMemory(*Buffer)
        ProcedureReturn #False
      EndIf
    Next
    *Text\s = PeekS(*Buffer + DataOffset, Size - DataOffset, #PB_UTF8 | #PB_ByteLength)
    FreeMemory(*Buffer)
    ProcedureReturn #True
  EndProcedure

  ; Write UTF-8 text and verify the resulting file size.
  Procedure.i WriteUTF8(Path.s, Text.s, WriteBOM.i = #False)
    Protected File.i = CreateFile(#PB_Any, Path), Ok.i, *BOM
    Protected ExpectedSize.q = StringByteLength(Text, #PB_UTF8) + Bool(WriteBOM) * 3
    If Not File
      ProcedureReturn #False
    EndIf
    If WriteBOM
      *BOM = AllocateMemory(3)
      If Not *BOM
        CloseFile(File)
        ProcedureReturn #False
      EndIf
      PokeA(*BOM, $EF)
      PokeA(*BOM + 1, $BB)
      PokeA(*BOM + 2, $BF)
      Ok = Bool(WriteData(File, *BOM, 3) = 3)
      FreeMemory(*BOM)
      If Not Ok
        CloseFile(File)
        ProcedureReturn #False
      EndIf
    EndIf
    Ok = WriteString(File, Text, #PB_UTF8)
    CloseFile(File)
    ProcedureReturn Bool(Ok <> 0 And FileSize(Path) = ExpectedSize)
  EndProcedure

  ; Create and write a new UTF-8 file without following or replacing an existing target.
  Procedure.i WriteExclusiveUTF8(Path.s, Text.s, WriteBOM.i = #False)
    Protected ExpectedSize.q = StringByteLength(Text, #PB_UTF8) + Bool(WriteBOM) * 3
    Protected Handle.i, Ok.i = #True, Written.i, *Buffer, BufferSize.i, *PathBytes
    Protected Attribute.l
    If Path = "" Or FileSize(Path) >= 0 Or Not SafeTarget(Path)
      ProcedureReturn #False
    EndIf
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      Handle = CreateFile_(Path, $40000000, 0, 0, 1, $02000080, 0)
      If Handle = -1
        ProcedureReturn #False
      EndIf
      Attribute = GetFileAttributes_(Path)
      If Attribute = -1 Or (Attribute & $400) <> 0
        CloseHandle_(Handle)
        DeleteFile(Path)
        ProcedureReturn #False
      EndIf
      BufferSize = StringByteLength(Text, #PB_UTF8) + Bool(WriteBOM) * 3
      *Buffer = AllocateMemory(BufferSize + 1)
      If Not *Buffer
        CloseHandle_(Handle)
        DeleteFile(Path)
        ProcedureReturn #False
      EndIf
      BufferSize = 0
      If WriteBOM
        PokeA(*Buffer, $EF) : PokeA(*Buffer + 1, $BB) : PokeA(*Buffer + 2, $BF)
        BufferSize = 3
      EndIf
      If StringByteLength(Text, #PB_UTF8) > 0
        PokeS(*Buffer + BufferSize, Text, -1, #PB_UTF8)
        BufferSize = BufferSize + StringByteLength(Text, #PB_UTF8)
      EndIf
      Ok = Bool(WriteFile_(Handle, *Buffer, BufferSize, @Written, 0) <> 0 And Written = BufferSize)
      FreeMemory(*Buffer)
      CloseHandle_(Handle)
      If Not Ok Or FileSize(Path) <> ExpectedSize
        DeleteFile(Path)
        ProcedureReturn #False
      EndIf
      ProcedureReturn #True
    CompilerElse
      *PathBytes = AllocateMemory(StringByteLength(Path, #PB_UTF8) + 1)
      If Not *PathBytes
        ProcedureReturn #False
      EndIf
      PokeS(*PathBytes, Path, -1, #PB_UTF8)
      CompilerIf #PB_Compiler_OS = #PB_OS_Linux
      Handle = PWA_Open(*PathBytes, $200C1, $180)
      CompilerElse
      Handle = PWA_Open(*PathBytes, $B01, $180)
      CompilerEndIf
      FreeMemory(*PathBytes)
      If Handle < 0
        ProcedureReturn #False
      EndIf
      If WriteBOM
        *Buffer = AllocateMemory(3)
        If Not *Buffer
          PWA_Close(Handle)
          DeleteFile(Path)
          ProcedureReturn #False
        EndIf
        PokeA(*Buffer, $EF) : PokeA(*Buffer + 1, $BB) : PokeA(*Buffer + 2, $BF)
        Ok = Bool(PWA_Write(Handle, *Buffer, 3) = 3)
        FreeMemory(*Buffer)
      EndIf
      If Ok
        BufferSize = StringByteLength(Text, #PB_UTF8)
        If BufferSize > 0
          *Buffer = AllocateMemory(BufferSize)
          If Not *Buffer
            Ok = #False
          Else
            PokeS(*Buffer, Text, -1, #PB_UTF8)
            Ok = Bool(PWA_Write(Handle, *Buffer, BufferSize) = BufferSize)
            FreeMemory(*Buffer)
          EndIf
        EndIf
      EndIf
      PWA_Close(Handle)
      If Not Ok Or FileSize(Path) <> ExpectedSize
        DeleteFile(Path)
        ProcedureReturn #False
      EndIf
      ProcedureReturn #True
    CompilerEndIf
  EndProcedure
EndModule

; Parse, validate and preserve project configuration.
Module Configuration
  ; ===== Internal Procedures =====

  ; Identify supported project configuration roots without exposing file content.
  Procedure.i IsSupportedProjectRoot(RootValue.i)
    Protected Value.i, App.i, Build.i, Icons.i, Discovery.i, Legacy.i
    If Not RootValue Or JSONType(RootValue) <> #PB_JSON_Object
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(RootValue, "format")
    If Value
      If JSONType(Value) <> #PB_JSON_String Or GetJSONString(Value) <> "spiderbasic-pwa-project"
        ProcedureReturn #False
      EndIf
      Value = GetJSONMember(RootValue, "formatVersion")
      If Not Value Or JSONType(Value) <> #PB_JSON_Number Or GetJSONDouble(Value) <> 1
        ProcedureReturn #False
      EndIf
      Value = GetJSONMember(RootValue, "schemaVersion")
      If Not Value Or JSONType(Value) <> #PB_JSON_Number Or GetJSONDouble(Value) <> 1
        ProcedureReturn #False
      EndIf
    Else
      Legacy = #True
      Value = GetJSONMember(RootValue, "schemaVersion")
      If Not Value Or JSONType(Value) <> #PB_JSON_Number Or GetJSONDouble(Value) <> 1
        ProcedureReturn #False
      EndIf
    EndIf
    App = GetJSONMember(RootValue, "app")
    Build = GetJSONMember(RootValue, "build")
    Icons = GetJSONMember(RootValue, "icons")
    If Not App Or JSONType(App) <> #PB_JSON_Object Or
       Not Build Or JSONType(Build) <> #PB_JSON_Object Or
       Not Icons Or JSONType(Icons) <> #PB_JSON_Object
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(Build, "htmlFile")
    If Value And JSONType(Value) <> #PB_JSON_String
      ProcedureReturn #False
    EndIf
    If Not GetJSONMember(App, "name") Or JSONType(GetJSONMember(App, "name")) <> #PB_JSON_String Or
       Not GetJSONMember(App, "shortName") Or JSONType(GetJSONMember(App, "shortName")) <> #PB_JSON_String Or
       Not GetJSONMember(Build, "outputDirectory") Or JSONType(GetJSONMember(Build, "outputDirectory")) <> #PB_JSON_String Or
       Not GetJSONMember(Icons, "icon192") Or JSONType(GetJSONMember(Icons, "icon192")) <> #PB_JSON_String Or
       Not GetJSONMember(Icons, "icon512") Or JSONType(GetJSONMember(Icons, "icon512")) <> #PB_JSON_String Or
       Not GetJSONMember(RootValue, "resources") Or JSONType(GetJSONMember(RootValue, "resources")) <> #PB_JSON_Array
      ProcedureReturn #False
    EndIf
    If Not Legacy
      Value = GetJSONMember(RootValue, "projectDirectory")
      Discovery = GetJSONMember(RootValue, "resourceDiscovery")
      If Not Value Or JSONType(Value) <> #PB_JSON_String Or
         Not GetJSONMember(RootValue, "exclude") Or JSONType(GetJSONMember(RootValue, "exclude")) <> #PB_JSON_Array Or
         Not Discovery Or JSONType(Discovery) <> #PB_JSON_Object Or
         Not GetJSONMember(Discovery, "enabled") Or JSONType(GetJSONMember(Discovery, "enabled")) <> #PB_JSON_Boolean Or
         Not GetJSONMember(Discovery, "staticAnalysis") Or JSONType(GetJSONMember(Discovery, "staticAnalysis")) <> #PB_JSON_Boolean Or
         Not GetJSONMember(Discovery, "directories") Or JSONType(GetJSONMember(Discovery, "directories")) <> #PB_JSON_Array Or
         Not GetJSONMember(Discovery, "navigationFallback") Or JSONType(GetJSONMember(Discovery, "navigationFallback")) <> #PB_JSON_Boolean
        ProcedureReturn #False
      EndIf
    EndIf
    ProcedureReturn #True
  EndProcedure

  ; Validate an existing target before allowing Configuration::Save() to replace it.
  Procedure.i IsSupportedProjectFile(Path.s)
    Protected JSON.i, RootValue.i
    If FileSize(Path) < 0 Or Not FileSystem::SafeTarget(Path)
      ProcedureReturn #False
    EndIf
    JSON = LoadJSON(#PB_Any, Path)
    If Not JSON
      ProcedureReturn #False
    EndIf
    RootValue = JSONValue(JSON)
    If Not IsSupportedProjectRoot(RootValue)
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    FreeJSON(JSON)
    ProcedureReturn #True
  EndProcedure

  ; Read a string member from a JSON object.
  Procedure.s GetString(Object.i, Key.s)
    Protected Value.i = GetJSONMember(Object, Key)
    If Value And JSONType(Value) = #PB_JSON_String
      ProcedureReturn GetJSONString(Value)
    EndIf
    ProcedureReturn ""
  EndProcedure

  ; ===== Public Procedures =====

  ; Validate a hexadecimal RGB color.
  Procedure.i IsHexColor(Value.s)
    Protected I.i
    If Len(Value) <> 7 Or Left(Value, 1) <> "#"
      ProcedureReturn #False
    EndIf
    For I = 2 To 7
      If Not FindString("0123456789abcdef", LCase(Mid(Value, I, 1)))
        ProcedureReturn #False
      EndIf
    Next
    ProcedureReturn #True
  EndProcedure

  ; Check whether an existing file is a supported PWA project.
  Procedure.i IsProjectFile(Path.s)
    ProcedureReturn IsSupportedProjectFile(FileSystem::Absolute(Path))
  EndProcedure

  ; ===== Internal Procedures =====

  ; Set a JSON string member.
  Procedure.i SetStringMember(Object.i, Key.s, Text.s)
    Protected Value.i = GetJSONMember(Object, Key)
    If Not Value
      Value = AddJSONMember(Object, Key)
    EndIf
    If Not Value
      ProcedureReturn #False
    EndIf
    SetJSONString(Value, Text)
    ProcedureReturn #True
  EndProcedure

  ; Set a JSON boolean member.
  Procedure.i SetBooleanMember(Object.i, Key.s, State.i)
    Protected Value.i = GetJSONMember(Object, Key)
    If Not Value
      Value = AddJSONMember(Object, Key)
    EndIf
    If Not Value
      ProcedureReturn #False
    EndIf
    SetJSONBoolean(Value, State)
    ProcedureReturn #True
  EndProcedure

  ; Set a JSON integer member.
  Procedure.i SetIntegerMember(Object.i, Key.s, Number.i)
    Protected Value.i = GetJSONMember(Object, Key)
    If Not Value
      Value = AddJSONMember(Object, Key)
    EndIf
    If Not Value
      ProcedureReturn #False
    EndIf
    SetJSONInteger(Value, Number)
    ProcedureReturn #True
  EndProcedure

  ; Set a JSON 64-bit integer member.
  Procedure.i SetQuadMember(Object.i, Key.s, Number.q)
    Protected Value.i = GetJSONMember(Object, Key)
    If Not Value
      Value = AddJSONMember(Object, Key)
    EndIf
    If Not Value
      ProcedureReturn #False
    EndIf
    SetJSONQuad(Value, Number)
    ProcedureReturn #True
  EndProcedure

  ; Get or create a JSON object member.
  Procedure.i ObjectMember(Object.i, Key.s)
    Protected Value.i = GetJSONMember(Object, Key)
    If Not Value
      Value = SetJSONObject(AddJSONMember(Object, Key))
    EndIf
    If Value And JSONType(Value) <> #PB_JSON_Object
      ProcedureReturn 0
    EndIf
    ProcedureReturn Value
  EndProcedure

  ; Prepare a JSON array member.
  Procedure.i ArrayMember(Object.i, Key.s)
    Protected Value.i = GetJSONMember(Object, Key)
    If Not Value
      Value = AddJSONMember(Object, Key)
    EndIf
    If Not Value
      ProcedureReturn 0
    EndIf
    ProcedureReturn SetJSONArray(Value)
  EndProcedure

  ; ===== Public Procedures =====

  ; Recursively copy a JSON value.
  Procedure.i CopyJSONValue(Source.i, Destination.i)
    Protected Type.i, Index.i, Child.i, NewChild.i, Key.s
    Select JSONType(Source)
      Case #PB_JSON_Null
        SetJSONNull(Destination)
      Case #PB_JSON_String
        SetJSONString(Destination, GetJSONString(Source))
      Case #PB_JSON_Number
        SetJSONDouble(Destination, GetJSONDouble(Source))
      Case #PB_JSON_Boolean
        SetJSONBoolean(Destination, GetJSONBoolean(Source))
      Case #PB_JSON_Array
        SetJSONArray(Destination)
        For Index = 0 To JSONArraySize(Source) - 1
          Child = GetJSONElement(Source, Index)
          NewChild = AddJSONElement(Destination)
          If Not CopyJSONValue(Child, NewChild)
            ProcedureReturn #False
          EndIf
        Next
      Case #PB_JSON_Object
        SetJSONObject(Destination)
        If ExamineJSONMembers(Source)
          While NextJSONMember(Source)
            Key = JSONMemberKey(Source)
            Child = JSONMemberValue(Source)
            NewChild = AddJSONMember(Destination, Key)
            If Not CopyJSONValue(Child, NewChild)
              ProcedureReturn #False
            EndIf
          Wend
        EndIf
      Default
        ProcedureReturn #False
    EndSelect
    ProcedureReturn #True
  EndProcedure

  ; ===== Internal Procedures =====

  ; Preserve additional managed-resource JSON fields.
  Procedure.s CaptureManagedExtras(Source.i)
    Protected JSON.i = CreateJSON(#PB_Any), RootValue.i, Child.i, Destination.i, Key.s, Result.s
    If Not JSON
      ProcedureReturn ""
    EndIf
    RootValue = SetJSONObject(JSONValue(JSON))
    If ExamineJSONMembers(Source)
      While NextJSONMember(Source)
        Key = JSONMemberKey(Source)
        If Key <> "source" And Key <> "target" And Key <> "offline" And Key <> "overwrite"
          Child = JSONMemberValue(Source)
          Destination = AddJSONMember(RootValue, Key)
          If Not CopyJSONValue(Child, Destination)
            FreeJSON(JSON)
            ProcedureReturn ""
          EndIf
        EndIf
      Wend
    EndIf
    Result = ComposeJSON(JSON)
    FreeJSON(JSON)
    ProcedureReturn Result
  EndProcedure

  ; ===== Public Procedures =====

  ; Initialize a new project.
  Procedure.i NewProject(Path.s)
    Protected RootValue.i, App.i, Build.i, Icons.i, Discovery.i, RuntimeObject.i, IconConfig.i, Array.i
    If ConfigData
      FreeJSON(ConfigData)
    EndIf
    ConfigData = CreateJSON(#PB_Any)
    If Not ConfigData
      ProcedureReturn #False
    EndIf
    AppVersion = ""
    RootValue = SetJSONObject(JSONValue(ConfigData))
    SetJSONInteger(AddJSONMember(RootValue, "schemaVersion"), 1)
    SetJSONString(AddJSONMember(RootValue, "projectDirectory"), "")
    App = SetJSONObject(AddJSONMember(RootValue, "app"))
    SetJSONString(AddJSONMember(App, "name"), "Neue SpiderBasic-App")
    SetJSONString(AddJSONMember(App, "shortName"), "SpiderApp")
    SetJSONString(AddJSONMember(App, "description"), "")
    SetJSONString(AddJSONMember(App, "version"), "")
    SetJSONString(AddJSONMember(App, "themeColor"), "#407e01")
    SetJSONString(AddJSONMember(App, "backgroundColor"), "#ffffff")
    SetJSONString(AddJSONMember(App, "display"), "standalone")
    SetJSONString(AddJSONMember(App, "orientation"), "any")
    Build = SetJSONObject(AddJSONMember(RootValue, "build"))
    SetJSONString(AddJSONMember(Build, "outputDirectory"), "")
    SetJSONString(AddJSONMember(Build, "htmlFile"), "index.html")
    SetJSONString(AddJSONMember(Build, "startUrl"), "")
    SetJSONString(AddJSONMember(Build, "scope"), "./")
    Icons = SetJSONObject(AddJSONMember(RootValue, "icons"))
    SetJSONString(AddJSONMember(Icons, "icon192"), "icons/icon-192.png")
    SetJSONString(AddJSONMember(Icons, "icon512"), "icons/icon-512.png")
    SetJSONString(AddJSONMember(Icons, "maskable512"), "icons/icon-maskable-512.png")
    SetJSONString(AddJSONMember(Icons, "appleTouchIcon"), "icons/apple-touch-icon.png")
    SetJSONString(AddJSONMember(Icons, "favicon32"), "icons/favicon-32.png")
    SetJSONString(AddJSONMember(Icons, "favicon16"), "icons/favicon-16.png")
    SetJSONArray(AddJSONMember(RootValue, "resources"))
    SetJSONArray(AddJSONMember(RootValue, "exclude"))
    Discovery = SetJSONObject(AddJSONMember(RootValue, "resourceDiscovery"))
    SetJSONBoolean(AddJSONMember(Discovery, "enabled"), #True)
    SetJSONBoolean(AddJSONMember(Discovery, "staticAnalysis"), #True)
    SetJSONArray(AddJSONMember(Discovery, "directories"))
    SetJSONBoolean(AddJSONMember(Discovery, "navigationFallback"), #True)
    RuntimeObject = SetJSONObject(AddJSONMember(RootValue, "runtimeCache"))
    SetJSONBoolean(AddJSONMember(RuntimeObject, "enabled"), #False)
    SetJSONInteger(AddJSONMember(RuntimeObject, "maxEntries"), 100)
    SetJSONQuad(AddJSONMember(RuntimeObject, "maxBytes"), 16777216)
    SetJSONArray(AddJSONMember(RuntimeObject, "allowlist"))
    IconConfig = SetJSONObject(AddJSONMember(RootValue, "iconGeneration"))
    SetJSONString(AddJSONMember(IconConfig, "source"), "")
    SetJSONInteger(AddJSONMember(IconConfig, "marginPercent"), 22)
    SetJSONString(AddJSONMember(IconConfig, "backgroundMode"), "theme")
    SetJSONString(AddJSONMember(IconConfig, "backgroundColor"), "#ffffff")
    SetJSONBoolean(AddJSONMember(IconConfig, "overwrite"), #False)
    Array = SetJSONArray(AddJSONMember(IconConfig, "generate"))
    SetJSONString(AddJSONElement(Array), "icon192")
    SetJSONString(AddJSONElement(Array), "icon512")
    SetJSONString(AddJSONElement(Array), "maskable512")
    SetJSONString(AddJSONElement(Array), "appleTouchIcon")
    SetJSONString(AddJSONElement(Array), "favicon32")
    SetJSONString(AddJSONElement(Array), "favicon16")
    SetJSONArray(AddJSONMember(RootValue, "managedResources"))
    ConfigPath = FileSystem::Absolute(Path)
    ProjectDirectory = ""
    OutputConfig = ""
    Root = ""
    Entry = "index.html"
    Name = "Neue SpiderBasic-App"
    ShortName = "SpiderApp"
    Description = ""
    Theme = "#407e01"
    Background = "#ffffff"
    Icon192 = "icons\icon-192.png"
    Icon512 = "icons\icon-512.png"
    IconMaskable512 = "icons\icon-maskable-512.png"
    AppleTouchIcon = "icons\apple-touch-icon.png"
    Favicon32 = "icons\favicon-32.png"
    Favicon16 = "icons\favicon-16.png"
    Display = "standalone"
    Orientation = "any"
    StartURL = ""
    Scope = "./"
    IconSource = ""
    IconMargin = 22
    IconBackgroundMode = "theme"
    IconBackground = "#ffffff"
    IconOverwrite = #False
    ProjectDirectory = ""
    DiscoveryEnabled = #True
    StaticAnalysis = #True
    RuntimeCacheEnabled = #False
    RuntimeCacheMaxEntries = 100
    RuntimeCacheMaxBytes = 16777216
    NavigationFallback = #True
    ClearList(Resources())
    ClearList(ResourceRequests())
    ClearList(Excluded())
    ClearList(Directories())
    ClearList(RuntimeAllowlist())
    ClearList(Managed())
    ClearList(GeneratedIcons())
    ProcedureReturn #True
  EndProcedure

  ; Serialize and save the project configuration.
  Procedure.i Save(Path.s)
    Protected Full.s = FileSystem::Absolute(Path), Temp.s, JSONText.s, SavedOutput.s, RootValue.i, App.i, Build.i, Icons.i, Discovery.i, RuntimeObject.i, IconConfig.i
    Protected Array.i, Item.i, Parent.s, Index.i, ExtraJSONDocument.i, ExtraJSONRoot.i, ExtraChild.i, ExtraDestination.i, ExtraKey.s, Key.s
    Protected Existing.i, ExistingHash.s
    Existing = Bool(FileSize(Full) >= 0)
    If Full = "" Or Not FileSystem::SafeTarget(Full)
      Diagnostics::Error("Konfigurationsziel ist ungueltig oder unsicher: " + Path)
      ProcedureReturn #False
    EndIf
    If FileSize(Full) = -2
      Diagnostics::Error("Konfigurationsziel ist ein Verzeichnis statt einer Datei.")
      ProcedureReturn #False
    EndIf
    If Existing
      If Not IsSupportedProjectFile(Full)
        Diagnostics::Error("Vorhandene Zieldatei ist keine eindeutig erkannte PWA-Projektkonfiguration.")
        ProcedureReturn #False
      EndIf
      UseSHA2Fingerprint()
      ExistingHash = FileFingerprint(Full, #PB_Cipher_SHA2, 256)
      If ExistingHash = ""
        Diagnostics::Error("Vorhandene PWA-Projektkonfiguration konnte nicht sicher gelesen werden.")
        ProcedureReturn #False
      EndIf
    EndIf
    If Not ConfigData
      ConfigData = CreateJSON(#PB_Any)
      If Not ConfigData
        ProcedureReturn #False
      EndIf
      SetJSONObject(JSONValue(ConfigData))
    EndIf
    RootValue = JSONValue(ConfigData)
    SetStringMember(RootValue, "format", "spiderbasic-pwa-project")
    SetIntegerMember(RootValue, "formatVersion", 1)
    App = ObjectMember(RootValue, "app")
    Build = ObjectMember(RootValue, "build")
    Icons = ObjectMember(RootValue, "icons")
    Discovery = ObjectMember(RootValue, "resourceDiscovery")
    RuntimeObject = ObjectMember(RootValue, "runtimeCache")
    IconConfig = ObjectMember(RootValue, "iconGeneration")
    If Not App Or Not Build Or Not Icons Or Not Discovery Or Not RuntimeObject Or Not IconConfig
      Diagnostics::Error("Konfiguration enthaelt ungueltige bekannte JSON-Objekte.")
      ProcedureReturn #False
    EndIf
    SetIntegerMember(RootValue, "schemaVersion", 1)
    SetStringMember(RootValue, "projectDirectory", ProjectDirectory)
    SetStringMember(App, "name", Name)
    SetStringMember(App, "shortName", ShortName)
    SetStringMember(App, "description", Description)
    SetStringMember(App, "version", AppVersion)
    SetStringMember(App, "themeColor", Theme)
    SetStringMember(App, "backgroundColor", Background)
    SetStringMember(App, "display", Display)
    SetStringMember(App, "orientation", Orientation)
    If OutputConfig <> "" And LCase(Full) = LCase(ConfigPath)
      SavedOutput = OutputConfig
    Else
      SavedOutput = Root
    EndIf
    SetStringMember(Build, "outputDirectory", SavedOutput)
    SetStringMember(Build, "htmlFile", Entry)
    SetStringMember(Build, "startUrl", StartURL)
    SetStringMember(Build, "scope", Scope)
    SetStringMember(Icons, "icon192", ReplaceString(Icon192, "\", "/"))
    SetStringMember(Icons, "icon512", ReplaceString(Icon512, "\", "/"))
    SetStringMember(Icons, "maskable512", ReplaceString(IconMaskable512, "\", "/"))
    SetStringMember(Icons, "appleTouchIcon", ReplaceString(AppleTouchIcon, "\", "/"))
    SetStringMember(Icons, "favicon32", ReplaceString(Favicon32, "\", "/"))
    SetStringMember(Icons, "favicon16", ReplaceString(Favicon16, "\", "/"))
    Array = ArrayMember(RootValue, "resources")
    ForEach Resources()
      Key = LCase(Resources())
      If Not (FindMapElement(ResourceOrigins(), Key) And ResourceOrigins() = "icon")
        SetJSONString(AddJSONElement(Array), ReplaceString(Resources(), "\", "/"))
      EndIf
    Next
    Array = ArrayMember(RootValue, "exclude")
    ForEach Excluded()
      SetJSONString(AddJSONElement(Array), ReplaceString(Excluded(), "\", "/"))
    Next
    SetBooleanMember(Discovery, "enabled", DiscoveryEnabled)
    SetBooleanMember(Discovery, "staticAnalysis", StaticAnalysis)
    SetBooleanMember(Discovery, "navigationFallback", NavigationFallback)
    Array = ArrayMember(Discovery, "directories")
    ForEach Directories()
      SetJSONString(AddJSONElement(Array), ReplaceString(Directories(), "\", "/"))
    Next
    SetBooleanMember(RuntimeObject, "enabled", RuntimeCacheEnabled)
    SetIntegerMember(RuntimeObject, "maxEntries", RuntimeCacheMaxEntries)
    SetQuadMember(RuntimeObject, "maxBytes", RuntimeCacheMaxBytes)
    Array = ArrayMember(RuntimeObject, "allowlist")
    ForEach RuntimeAllowlist()
      SetJSONString(AddJSONElement(Array), ReplaceString(RuntimeAllowlist(), "\", "/"))
    Next
    SetStringMember(IconConfig, "source", IconSource)
    SetIntegerMember(IconConfig, "marginPercent", IconMargin)
    SetStringMember(IconConfig, "backgroundMode", IconBackgroundMode)
    SetStringMember(IconConfig, "backgroundColor", IconBackground)
    SetBooleanMember(IconConfig, "overwrite", IconOverwrite)
    Array = ArrayMember(IconConfig, "generate")
    ForEach GeneratedIcons()
      SetJSONString(AddJSONElement(Array), GeneratedIcons())
    Next
    Array = ArrayMember(RootValue, "managedResources")
    ForEach Managed()
      Item = SetJSONObject(AddJSONElement(Array))
      SetJSONString(AddJSONMember(Item, "source"), Managed()\Source)
      SetJSONString(AddJSONMember(Item, "target"), ReplaceString(Managed()\Target, "\", "/"))
      SetJSONBoolean(AddJSONMember(Item, "offline"), Managed()\Offline)
      SetJSONBoolean(AddJSONMember(Item, "overwrite"), Managed()\Overwrite)
      If Managed()\ExtraJSON <> ""
        ExtraJSONDocument = CreateJSON(#PB_Any)
        If Not ExtraJSONDocument Or Not ParseJSON(ExtraJSONDocument, Managed()\ExtraJSON)
          If ExtraJSONDocument : FreeJSON(ExtraJSONDocument) : EndIf
          Diagnostics::Error("Unbekannte Felder einer verwalteten Ressource konnten nicht erhalten werden.")
          ProcedureReturn #False
        EndIf
        ExtraJSONRoot = JSONValue(ExtraJSONDocument)
        If JSONType(ExtraJSONRoot) <> #PB_JSON_Object
          FreeJSON(ExtraJSONDocument)
          Diagnostics::Error("Erweiterungsfelder einer verwalteten Ressource sind ungueltig.")
          ProcedureReturn #False
        EndIf
        If ExamineJSONMembers(ExtraJSONRoot)
          While NextJSONMember(ExtraJSONRoot)
            ExtraKey = JSONMemberKey(ExtraJSONRoot)
            ExtraChild = JSONMemberValue(ExtraJSONRoot)
            ExtraDestination = AddJSONMember(Item, ExtraKey)
            If Not ExtraDestination Or Not CopyJSONValue(ExtraChild, ExtraDestination)
              FreeJSON(ExtraJSONDocument)
              Diagnostics::Error("Unbekanntes Feld einer verwalteten Ressource konnte nicht kopiert werden: " + ExtraKey)
              ProcedureReturn #False
            EndIf
          Wend
        EndIf
        FreeJSON(ExtraJSONDocument)
      EndIf
    Next
    JSONText = ComposeJSON(ConfigData, #PB_JSON_PrettyPrint) + #LF$
    Parent = GetPathPart(Full)
    Repeat
      Temp = Parent + ".pwa-config-" + Str(Date()) + "-" + Str(Random(2147483647)) + "-" + Str(Random(2147483647)) + ".tmp"
    Until FileSize(Temp) < 0 And FileSystem::SafeTarget(Temp)
    If Not FileSystem::WriteExclusiveUTF8(Temp, JSONText)
      Diagnostics::Error("Temporare Konfigurationsdatei konnte nicht geschrieben werden.")
      ProcedureReturn #False
    EndIf
    If Existing
      UseSHA2Fingerprint()
      If FileSize(Full) < 0 Or FileFingerprint(Full, #PB_Cipher_SHA2, 256) <> ExistingHash Or Not IsSupportedProjectFile(Full)
        DeleteFile(Temp)
        Diagnostics::Error("Zieldatei wurde vor dem Speichern veraendert oder ist nicht mehr als PWA-Projekt erkennbar.")
        ProcedureReturn #False
      EndIf
    ElseIf FileSize(Full) >= 0 Or FileSize(Full) = -2
      DeleteFile(Temp)
      Diagnostics::Error("Konfigurationsziel wurde zwischenzeitlich angelegt.")
      ProcedureReturn #False
    EndIf
    If Not FileSystem::ReplaceFile(Temp, Full, Existing)
      DeleteFile(Temp)
      Diagnostics::Error("Konfigurationsdatei konnte nicht atomar gespeichert werden: " + Full)
      ProcedureReturn #False
    EndIf
    ConfigPath = Full
    OutputConfig = SavedOutput
    ProcedureReturn #True
  EndProcedure

  ; Check whether the icon key is generated.
  Procedure.i IsGeneratedIcon(Key.s)
    ForEach GeneratedIcons()
      If LCase(GeneratedIcons()) = LCase(Key)
        ProcedureReturn #True
      EndIf
    Next
    ProcedureReturn #False
  EndProcedure

  ; ===== Internal Procedures =====

  ; Validate an icon file and its dimensions.
  Procedure.i ValidateIcon(Path.s, Size.i)
    Protected Image.i
    UsePNGImageDecoder()
    Image = LoadImage(#PB_Any, Path)
    If Not Image
      ProcedureReturn #False
    EndIf
    If ImageFormat(Image) = #PB_ImagePlugin_PNG And ImageWidth(Image) = Size And ImageHeight(Image) = Size
      FreeImage(Image)
      ProcedureReturn #True
    EndIf
    FreeImage(Image)
    ProcedureReturn #False
  EndProcedure

  ; ===== Public Procedures =====

  ; Find a managed resource by target path.
  Procedure.i FindManaged(Path.s)
    ForEach Managed()
      If LCase(Managed()\Target) = LCase(Path)
        ProcedureReturn ListIndex(Managed())
      EndIf
    Next
    ProcedureReturn -1
  EndProcedure

  ; Return the source path of a managed resource.
  Procedure.s ManagedSource(Path.s)
    ForEach Managed()
      If LCase(Managed()\Target) = LCase(Path)
        ProcedureReturn Managed()\Source
      EndIf
    Next
    ProcedureReturn ""
  EndProcedure

  ; Determine the size of a managed resource.
  Procedure.i ManagedSize(Path.s)
    Protected Source.s = ManagedSource(Path)
    If Source <> ""
      ProcedureReturn FileSize(Source)
    EndIf
    ProcedureReturn FileSize(Root + Path)
  EndProcedure

  ; Add a manually specified cache resource.
  Procedure.i AddResource(Path.s)
    ProcedureReturn AddResourceFrom(Path, "manual", #False)
  EndProcedure

  ; Register a resource with its discovery origin.
  Procedure.i AddResourceFrom(Path.s, Source.s, MissingAllowed.i)
    Protected Other.s, Original.s = Path, Key.s
    Path = FileSystem::Relative(Path)
    If Path = ""
      Diagnostics::Error("Ungueltige Ressource: " + Original)
      ProcedureReturn #False
    EndIf
    If (Source = "static" Or Source = "directory") And IsExcluded(Path)
      ProcedureReturn #True
    EndIf
    If (Not FileSystem::SafePath(Root + Path) Or FileSize(Root + Path) < 0) And Not Assets::IsPlanned(Path)
      If MissingAllowed
        ForEach MissingResources()
          If LCase(MissingResources()) = LCase(Path)
            ProcedureReturn #True
          EndIf
        Next
        AddElement(MissingResources())
        MissingResources() = Path
        ProcedureReturn #True
      EndIf
      Diagnostics::Error("Ungueltige oder fehlende Ressource: " + Original)
      ProcedureReturn #False
    EndIf
    If LCase(Path) = LCase(Entry) Or LCase(Path) = "sw.js" Or LCase(Path) = "pwa-register.js" Or LCase(Path) = "manifest.webmanifest" Or Left(LCase(Path), 12) = ".pwa-backup/"
      Diagnostics::Error("Ressource kollidiert mit einer Toolkit-Datei: " + Path)
      ProcedureReturn #False
    EndIf
    Key = LCase(Path)
    ForEach Resources()
      Other = Resources()
      If LCase(Other) = LCase(Path)
        If FindMapElement(ResourceOrigins(), Key)
          If Not FindString("," + ResourceOrigins() + ",", "," + Source + ",")
            ResourceOrigins() + "," + Source
          EndIf
        EndIf
        ProcedureReturn #True
      EndIf
    Next
    AddElement(Resources())
    Resources() = Path
    AddMapElement(ResourceOrigins(), Key)
    ResourceOrigins() = Source
    ProcedureReturn #True
  EndProcedure

  ; Register a resource exclusion.
  Procedure.i AddExcluded(Path.s)
    Protected Other.s, Original.s = Path, Directory.i
    If Right(Path, 1) = "/" Or Right(Path, 1) = "\"
      Directory = #True
      Path = Left(Path, Len(Path) - 1)
    EndIf
    Path = FileSystem::Relative(Path)
    If Path = ""
      Diagnostics::Error("Ungueltige ausgeschlossene Ressource: " + Original)
      ProcedureReturn #False
    EndIf
    If Directory
      Path + "/"
    EndIf
    ForEach Excluded()
      Other = Excluded()
      If LCase(Other) = LCase(Path)
        ProcedureReturn #True
      EndIf
    Next
    AddElement(Excluded())
    Excluded() = Path
    ProcedureReturn #True
  EndProcedure

  ; Load and validate project settings and overrides.
  Procedure.i Load(Path.s, OutputOverride.s, HtmlOverride.s)
    Protected Config.s = FileSystem::Absolute(Path), JSON.i, RootValue.i, App.i, Build.i, Icons.i, Value.i, I.i
    Protected Output.s, RootCheck.s, Raw.s, Count.i, Dir.i, Candidate.s, ExcludeValue.i, Discovery.i, RuntimeObject.i, ArrayValue.i
    Protected DirectoryPath.s, RuntimePath.s, PatternPath.s, PatternDirectory.i, Number.d, IconConfig.i
    Protected ManagedArray.i, ManagedItem.i, SourcePath.s, TargetPath.s, SourceAbsolute.s, OutputKey.s, ExpectedSize.i, SourceImage.i, SourceValid.i
    If ConfigData
      FreeJSON(ConfigData)
      ConfigData = 0
    EndIf
    ClearList(Resources())
    ClearList(ResourceRequests())
    ClearList(Excluded())
    ClearList(Directories())
    ClearList(RuntimeAllowlist())
    ClearList(Managed())
    ClearList(GeneratedIcons())
    ClearList(MissingResources())
    ClearList(ExternalOrigins())
    ClearList(DiscoveryWarnings())
    ClearMap(ResourceOrigins())
    DiscoveryEnabled = #True
    StaticAnalysis = #True
    RuntimeCacheEnabled = #False
    RuntimeCacheMaxEntries = 100
    RuntimeCacheMaxBytes = 16777216
    NavigationFallback = #False
    AppVersion = ""
    Display = "standalone"
    Orientation = "any"
    StartURL = ""
    Scope = "./"
    IconSource = ""
    IconMargin = 22
    IconBackgroundMode = "theme"
    IconBackground = "#ffffff"
    IconOverwrite = #False
    IconMaskable512 = ""
    AppleTouchIcon = ""
    Favicon32 = ""
    Favicon16 = ""
    If Config = "" Or Not FileSystem::SafePath(Config) Or FileSize(Config) < 0
      Diagnostics::Error("Konfigurationsdatei nicht gefunden oder unsicher: " + Path)
      ProcedureReturn #False
    EndIf
    JSON = LoadJSON(#PB_Any, Config)
    If Not JSON
      Diagnostics::Error("JSON kann nicht gelesen werden: " + JSONErrorMessage())
      ProcedureReturn #False
    EndIf
    RootValue = JSONValue(JSON)
    If Not IsSupportedProjectRoot(RootValue)
      Diagnostics::Error("JSON ist keine eindeutig erkannte, unterstuetzte PWA-Projektkonfiguration.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(RootValue, "schemaVersion")
    If JSONType(RootValue) <> #PB_JSON_Object Or Not Value Or JSONType(Value) <> #PB_JSON_Number Or GetJSONDouble(Value) <> 1
      Diagnostics::Error("schemaVersion muss 1 sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    App = GetJSONMember(RootValue, "app")
    Build = GetJSONMember(RootValue, "build")
    Icons = GetJSONMember(RootValue, "icons")
    If Not App Or Not Build Or Not Icons Or JSONType(App) <> #PB_JSON_Object Or JSONType(Build) <> #PB_JSON_Object Or JSONType(Icons) <> #PB_JSON_Object
      Diagnostics::Error("app, build und icons muessen JSON-Objekte sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(RootValue, "projectDirectory")
    If Value
      If JSONType(Value) <> #PB_JSON_String
        Diagnostics::Error("projectDirectory muss ein Pfadstring sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Raw = GetJSONString(Value)
      If Raw <> ""
        If Mid(Raw, 2, 2) = ":\"
          ProjectDirectory = FileSystem::Absolute(Raw)
        Else
          ProjectDirectory = FileSystem::Absolute(GetPathPart(Config) + Raw)
        EndIf
      EndIf
    EndIf
    Name = GetString(App, "name")
    ShortName = GetString(App, "shortName")
    Description = GetString(App, "description")
    AppVersion = GetString(App, "version")
    Theme = GetString(App, "themeColor")
    Background = GetString(App, "backgroundColor")
    Output = GetString(Build, "outputDirectory")
    OutputConfig = Output
    If Name = "" Or ShortName = "" Or (Output = "" And OutputOverride = "")
      Diagnostics::Error("app.name, app.shortName und build.outputDirectory (oder --output) sind erforderlich.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(App, "description")
    If Value And JSONType(Value) <> #PB_JSON_String
      Diagnostics::Error("app.description muss ein String sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(App, "version")
    If Value And JSONType(Value) <> #PB_JSON_String
      Diagnostics::Error("app.version muss ein String sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(App, "themeColor")
    If Value And (JSONType(Value) <> #PB_JSON_String Or Theme = "")
      Diagnostics::Error("app.themeColor muss ein nicht leerer String sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Theme = ""
      Theme = "#ffffff"
    EndIf
    Value = GetJSONMember(App, "backgroundColor")
    If Value And (JSONType(Value) <> #PB_JSON_String Or Background = "")
      Diagnostics::Error("app.backgroundColor muss ein nicht leerer String sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Background = ""
      Background = Theme
    EndIf
    Value = GetJSONMember(App, "display")
    If Value
      If JSONType(Value) <> #PB_JSON_String Or GetString(App, "display") = ""
        Diagnostics::Error("app.display muss ein nicht leerer String sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Display = GetString(App, "display")
    EndIf
    If Display <> "standalone" And Display <> "fullscreen" And Display <> "minimal-ui" And Display <> "browser"
      Diagnostics::Error("app.display muss standalone, fullscreen, minimal-ui oder browser sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(App, "orientation")
    If Value
      If JSONType(Value) <> #PB_JSON_String Or GetString(App, "orientation") = ""
        Diagnostics::Error("app.orientation muss ein nicht leerer String sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Orientation = GetString(App, "orientation")
    EndIf
    If FindString("|any|natural|landscape|landscape-primary|landscape-secondary|portrait|portrait-primary|portrait-secondary|", "|" + Orientation + "|") = 0
      Diagnostics::Error("app.orientation enthaelt einen nicht unterstuetzten Wert.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Not IsHexColor(Theme)
      Diagnostics::Error("themeColor muss #RRGGBB sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Not IsHexColor(Background)
      Diagnostics::Error("backgroundColor muss #RRGGBB sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If OutputOverride <> ""
      Output = OutputOverride
    EndIf
    If Mid(Output, 2, 2) = ":\" Or Mid(Output, 2, 2) = ":/"
      Root = FileSystem::Absolute(Output)
    Else
      Root = FileSystem::Absolute(GetPathPart(Config) + Output)
    EndIf
    RootCheck = Root
    If Len(RootCheck) > 3 And (Right(RootCheck, 1) = "/" Or Right(RootCheck, 1) = "\")
      RootCheck = Left(RootCheck, Len(RootCheck) - 1)
    EndIf
    If RootCheck = "" Or Not FileSystem::SafePath(RootCheck) Or FileSize(RootCheck) <> -2
      Diagnostics::Error("Ausgabeverzeichnis fehlt oder enthaelt einen Reparse-Point: " + Output)
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Right(Root, 1) <> "/" And Right(Root, 1) <> "\"
      Root + "/"
    EndIf
    Raw = HtmlOverride
    If Raw = ""
      Raw = GetString(Build, "htmlFile")
    EndIf
    If Raw = ""
      Value = GetJSONMember(Build, "htmlFile")
      If Value
        Diagnostics::Error("build.htmlFile muss ein nicht leerer String sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Dir = ExamineDirectory(#PB_Any, Root, "*.html")
      If Dir
        While NextDirectoryEntry(Dir)
          If DirectoryEntryType(Dir) = #PB_DirectoryEntry_File
            Candidate = DirectoryEntryName(Dir)
            Count + 1
          EndIf
        Wend
        FinishDirectory(Dir)
      EndIf
      If Count <> 1
        Diagnostics::Error("HTML-Datei nicht eindeutig; build.htmlFile angeben.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Raw = Candidate
    EndIf
    Entry = FileSystem::Relative(Raw)
    If Entry = "" Or FindString(Entry, "/") Or FindString(Entry, "\") Or LCase(GetExtensionPart(Entry)) <> "html" Or Not FileSystem::SafePath(Root + Entry) Or FileSize(Root + Entry) < 0
      Diagnostics::Error("HTML-Einstiegsdatei fehlt oder ist ungueltig: " + Raw)
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If LCase(Config) = LCase(Root + Entry) Or LCase(Config) = LCase(Root + "manifest.webmanifest") Or LCase(Config) = LCase(Root + "pwa-register.js") Or LCase(Config) = LCase(Root + "sw.js")
      Diagnostics::Error("Konfigurationsdatei kollidiert mit einer Ausgabedatei.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    Value = GetJSONMember(Build, "startUrl")
    If Value
      If JSONType(Value) <> #PB_JSON_String
        Diagnostics::Error("build.startUrl muss ein relativer URL-String sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      StartURL = GetString(Build, "startUrl")
      If StartURL <> "" And (Left(StartURL, 2) <> "./" Or FileSystem::Relative(Mid(StartURL, 3)) = "" Or FindString(StartURL, "?") Or FindString(StartURL, "#"))
        Diagnostics::Error("build.startUrl muss ein sicherer URL-Pfad innerhalb des Export-Scope sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
    EndIf
    Value = GetJSONMember(Build, "scope")
    If Value
      If JSONType(Value) <> #PB_JSON_String Or GetString(Build, "scope") = ""
        Diagnostics::Error("build.scope muss ein relativer URL-Pfad sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Scope = GetString(Build, "scope")
      If Scope <> "./"
        Raw = Mid(Scope, 3)
        If Right(Raw, 1) = "/"
          Raw = Left(Raw, Len(Raw) - 1)
        EndIf
        If Left(Scope, 2) <> "./" Or Right(Scope, 1) <> "/" Or FindString(Scope, "\") Or FileSystem::Relative(Raw) = ""
          Diagnostics::Error("build.scope muss ./ oder ein sicherer relativer Verzeichnispfad sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
      EndIf
    EndIf
    IconConfig = GetJSONMember(RootValue, "iconGeneration")
    If IconConfig
      If JSONType(IconConfig) <> #PB_JSON_Object
        Diagnostics::Error("iconGeneration muss ein JSON-Objekt sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Value = GetJSONMember(IconConfig, "source")
      If Value
        If JSONType(Value) <> #PB_JSON_String
          Diagnostics::Error("iconGeneration.source muss ein PNG-Pfad sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        Raw = GetString(IconConfig, "source")
        If Raw <> ""
          If Mid(Raw, 2, 2) = ":\"
            IconSource = FileSystem::Absolute(Raw)
          Else
            IconSource = FileSystem::Absolute(GetPathPart(Config) + Raw)
          EndIf
          If IconSource = "" Or Not FileSystem::SafePath(IconSource) Or FileSize(IconSource) < 0
            Diagnostics::Error("Icon-Quelldatei fehlt oder ist unsicher: " + Raw)
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
        EndIf
      EndIf
      Value = GetJSONMember(IconConfig, "marginPercent")
      If Value
        If JSONType(Value) <> #PB_JSON_Number
          Diagnostics::Error("iconGeneration.marginPercent muss eine ganze Zahl zwischen 0 und 40 sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        Number = GetJSONDouble(Value)
        If Number < 0 Or Number > 40 Or Number <> Int(Number)
          Diagnostics::Error("iconGeneration.marginPercent muss eine ganze Zahl zwischen 0 und 40 sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        IconMargin = Int(Number)
      EndIf
      Value = GetJSONMember(IconConfig, "backgroundMode")
      If Value
        If JSONType(Value) <> #PB_JSON_String
          Diagnostics::Error("iconGeneration.backgroundMode ist ungueltig.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        IconBackgroundMode = GetString(IconConfig, "backgroundMode")
      EndIf
      If FindString("|transparent|theme|background|custom|", "|" + IconBackgroundMode + "|") = 0
        Diagnostics::Error("iconGeneration.backgroundMode muss transparent, theme, background oder custom sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Value = GetJSONMember(IconConfig, "backgroundColor")
      If Value
        If JSONType(Value) <> #PB_JSON_String
          Diagnostics::Error("iconGeneration.backgroundColor muss #RRGGBB sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        IconBackground = GetString(IconConfig, "backgroundColor")
      EndIf
      If Not IsHexColor(IconBackground)
        Diagnostics::Error("iconGeneration.backgroundColor muss #RRGGBB sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Value = GetJSONMember(IconConfig, "overwrite")
      If Value
        If JSONType(Value) <> #PB_JSON_Boolean
          Diagnostics::Error("iconGeneration.overwrite muss boolean sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        IconOverwrite = GetJSONBoolean(Value)
      EndIf
      ArrayValue = GetJSONMember(IconConfig, "generate")
      If ArrayValue
        If JSONType(ArrayValue) <> #PB_JSON_Array
          Diagnostics::Error("iconGeneration.generate muss ein Array sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        For I = 0 To JSONArraySize(ArrayValue) - 1
          If JSONType(GetJSONElement(ArrayValue, I)) <> #PB_JSON_String
            Diagnostics::Error("Ungueltiger iconGeneration.generate-Eintrag.")
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          OutputKey = GetJSONString(GetJSONElement(ArrayValue, I))
          If FindString("|icon192|icon512|maskable512|appleTouchIcon|favicon32|favicon16|", "|" + OutputKey + "|") = 0 Or IsGeneratedIcon(OutputKey)
            Diagnostics::Error("Unbekannte oder doppelte Icon-Variante: " + OutputKey)
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          AddElement(GeneratedIcons())
          GeneratedIcons() = OutputKey
        Next
      EndIf
      If ListSize(GeneratedIcons()) > 0
        If IconSource <> ""
          UsePNGImageDecoder()
          SourceImage = LoadImage(#PB_Any, IconSource)
          If SourceImage
            SourceValid = Bool(ImageFormat(SourceImage) = #PB_ImagePlugin_PNG And ImageWidth(SourceImage) > 0 And ImageHeight(SourceImage) > 0)
            FreeImage(SourceImage)
          EndIf
          If Not SourceValid
            Diagnostics::Error("iconGeneration.source muss eine lesbare PNG-Datei sein.")
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
        EndIf
      EndIf
    EndIf
    Icon192 = FileSystem::Relative(GetString(Icons, "icon192"))
    Icon512 = FileSystem::Relative(GetString(Icons, "icon512"))
    IconMaskable512 = FileSystem::Relative(GetString(Icons, "maskable512"))
    AppleTouchIcon = FileSystem::Relative(GetString(Icons, "appleTouchIcon"))
    Favicon32 = FileSystem::Relative(GetString(Icons, "favicon32"))
    Favicon16 = FileSystem::Relative(GetString(Icons, "favicon16"))
    If Icon192 = "" Or Icon512 = ""
      Diagnostics::Error("icons.icon192 und icons.icon512 muessen vorhandene lokale Dateien sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Not IsGeneratedIcon("icon192") And Not AddResourceFrom(Icon192, "icon", #False)
      Diagnostics::Error("icons.icon192 muss eine vorhandene lokale Datei sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Not IsGeneratedIcon("icon512") And Not AddResourceFrom(Icon512, "icon", #False)
      Diagnostics::Error("icons.icon512 muss eine vorhandene lokale Datei sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Not IsGeneratedIcon("icon192") And Not ValidateIcon(Root + Icon192, 192)
      Diagnostics::Error("icon192 muss ein PNG mit 192 x 192 Pixeln sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Not IsGeneratedIcon("icon512") And Not ValidateIcon(Root + Icon512, 512)
      Diagnostics::Error("icon512 muss ein PNG mit 512 x 512 Pixeln sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If IsGeneratedIcon("maskable512") And IconMaskable512 = ""
      Diagnostics::Error("icons.maskable512 benoetigt fuer die Erzeugung einen Zielpfad.")
      FreeJSON(JSON)
      ProcedureReturn #False
    ElseIf IconMaskable512 <> "" And Not IsGeneratedIcon("maskable512")
      If Not AddResourceFrom(IconMaskable512, "icon", #False) Or Not ValidateIcon(Root + IconMaskable512, 512)
        Diagnostics::Error("icons.maskable512 muss ein PNG mit 512 x 512 Pixeln sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
    EndIf
    If IsGeneratedIcon("appleTouchIcon") And AppleTouchIcon = ""
      Diagnostics::Error("icons.appleTouchIcon benoetigt fuer die Erzeugung einen Zielpfad.")
      FreeJSON(JSON)
      ProcedureReturn #False
    ElseIf AppleTouchIcon <> "" And Not IsGeneratedIcon("appleTouchIcon")
      If Not AddResourceFrom(AppleTouchIcon, "icon", #False) Or Not ValidateIcon(Root + AppleTouchIcon, 180)
        Diagnostics::Error("icons.appleTouchIcon muss ein PNG mit 180 x 180 Pixeln sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
    EndIf
    If IsGeneratedIcon("favicon32") And Favicon32 = ""
      Diagnostics::Error("icons.favicon32 benoetigt fuer die Erzeugung einen Zielpfad.")
      FreeJSON(JSON)
      ProcedureReturn #False
    ElseIf Favicon32 <> "" And Not IsGeneratedIcon("favicon32")
      If Not AddResourceFrom(Favicon32, "icon", #False) Or Not ValidateIcon(Root + Favicon32, 32)
        Diagnostics::Error("icons.favicon32 muss ein PNG mit 32 x 32 Pixeln sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
    EndIf
    If IsGeneratedIcon("favicon16") And Favicon16 = ""
      Diagnostics::Error("icons.favicon16 benoetigt fuer die Erzeugung einen Zielpfad.")
      FreeJSON(JSON)
      ProcedureReturn #False
    ElseIf Favicon16 <> "" And Not IsGeneratedIcon("favicon16")
      If Not AddResourceFrom(Favicon16, "icon", #False) Or Not ValidateIcon(Root + Favicon16, 16)
        Diagnostics::Error("icons.favicon16 muss ein PNG mit 16 x 16 Pixeln sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
    EndIf
    Value = GetJSONMember(RootValue, "resources")
    If Value And JSONType(Value) <> #PB_JSON_Array
      Diagnostics::Error("resources muss ein Array lokaler Programmdateien sein.")
      FreeJSON(JSON)
      ProcedureReturn #False
    EndIf
    If Value
      For I = 0 To JSONArraySize(Value) - 1
        If JSONType(GetJSONElement(Value, I)) <> #PB_JSON_String Or Not AddResourceFrom(GetJSONString(GetJSONElement(Value, I)), "manual", #False)
          Diagnostics::Error("Ungueltiger resources-Eintrag.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
      Next
    EndIf
    ExcludeValue = GetJSONMember(RootValue, "exclude")
    If ExcludeValue
      If JSONType(ExcludeValue) <> #PB_JSON_Array
        Diagnostics::Error("exclude muss ein Array relativer Pfade sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      For I = 0 To JSONArraySize(ExcludeValue) - 1
        If JSONType(GetJSONElement(ExcludeValue, I)) <> #PB_JSON_String Or Not AddExcluded(GetJSONString(GetJSONElement(ExcludeValue, I)))
          Diagnostics::Error("Ungueltiger exclude-Eintrag.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
      Next
    EndIf
    Discovery = GetJSONMember(RootValue, "resourceDiscovery")
    If Discovery
      If JSONType(Discovery) <> #PB_JSON_Object
        Diagnostics::Error("resourceDiscovery muss ein JSON-Objekt sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Value = GetJSONMember(Discovery, "enabled")
      If Value
        If JSONType(Value) <> #PB_JSON_Boolean
          Diagnostics::Error("resourceDiscovery.enabled muss boolean sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        DiscoveryEnabled = GetJSONBoolean(Value)
      EndIf
      Value = GetJSONMember(Discovery, "staticAnalysis")
      If Value
        If JSONType(Value) <> #PB_JSON_Boolean
          Diagnostics::Error("resourceDiscovery.staticAnalysis muss boolean sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        StaticAnalysis = GetJSONBoolean(Value)
      EndIf
      Value = GetJSONMember(Discovery, "navigationFallback")
      If Value
        If JSONType(Value) <> #PB_JSON_Boolean
          Diagnostics::Error("resourceDiscovery.navigationFallback muss boolean sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        NavigationFallback = GetJSONBoolean(Value)
      EndIf
      ArrayValue = GetJSONMember(Discovery, "directories")
      If ArrayValue
        If JSONType(ArrayValue) <> #PB_JSON_Array
          Diagnostics::Error("resourceDiscovery.directories muss ein Array sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        For I = 0 To JSONArraySize(ArrayValue) - 1
          If JSONType(GetJSONElement(ArrayValue, I)) <> #PB_JSON_String
            Diagnostics::Error("Ungueltiger resourceDiscovery.directories-Eintrag.")
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          DirectoryPath = FileSystem::Relative(GetJSONString(GetJSONElement(ArrayValue, I)))
          If DirectoryPath = "" Or Not FileSystem::SafePath(Root + DirectoryPath) Or FileSize(Root + DirectoryPath) <> -2
            Diagnostics::Error("Ressourcenverzeichnis fehlt oder ist unsicher: " + GetJSONString(GetJSONElement(ArrayValue, I)))
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          AddElement(Directories())
          Directories() = DirectoryPath
        Next
      EndIf
    EndIf

    RuntimeObject = GetJSONMember(RootValue, "runtimeCache")
    If RuntimeObject
      If JSONType(RuntimeObject) <> #PB_JSON_Object
        Diagnostics::Error("runtimeCache muss ein JSON-Objekt sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      Value = GetJSONMember(RuntimeObject, "enabled")
      If Value
        If JSONType(Value) <> #PB_JSON_Boolean
          Diagnostics::Error("runtimeCache.enabled muss boolean sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        RuntimeCacheEnabled = GetJSONBoolean(Value)
      EndIf
      Value = GetJSONMember(RuntimeObject, "maxEntries")
      If Value
        If JSONType(Value) <> #PB_JSON_Number
          Diagnostics::Error("runtimeCache.maxEntries muss eine ganze Zahl zwischen 1 und 1000 sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        Number = GetJSONDouble(Value)
        If Number < 1 Or Number > 1000 Or Number <> Int(Number)
          Diagnostics::Error("runtimeCache.maxEntries muss eine ganze Zahl zwischen 1 und 1000 sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        RuntimeCacheMaxEntries = Int(Number)
      EndIf
      Value = GetJSONMember(RuntimeObject, "maxBytes")
      If Value
        If JSONType(Value) <> #PB_JSON_Number
          Diagnostics::Error("runtimeCache.maxBytes muss eine ganze Zahl zwischen 1 und 268435456 sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        Number = GetJSONDouble(Value)
        If Number < 1 Or Number > 268435456 Or Number <> Int(Number)
          Diagnostics::Error("runtimeCache.maxBytes muss eine ganze Zahl zwischen 1 und 268435456 sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        RuntimeCacheMaxBytes = Int(Number)
      EndIf
      ArrayValue = GetJSONMember(RuntimeObject, "allowlist")
      If ArrayValue
        If JSONType(ArrayValue) <> #PB_JSON_Array
          Diagnostics::Error("runtimeCache.allowlist muss ein Array sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        For I = 0 To JSONArraySize(ArrayValue) - 1
          If JSONType(GetJSONElement(ArrayValue, I)) <> #PB_JSON_String
            Diagnostics::Error("Ungueltiger runtimeCache.allowlist-Eintrag.")
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          RuntimePath = GetJSONString(GetJSONElement(ArrayValue, I))
          PatternDirectory = Bool(Right(RuntimePath, 1) = "/" Or Right(RuntimePath, 1) = "\")
          If PatternDirectory
            RuntimePath = Left(RuntimePath, Len(RuntimePath) - 1)
          EndIf
          PatternPath = FileSystem::Relative(RuntimePath)
          If PatternPath = "" Or Not FileSystem::SafePath(Root + PatternPath)
            Diagnostics::Error("Runtime-Cache-Pfad ist ungueltig oder unsicher: " + GetJSONString(GetJSONElement(ArrayValue, I)))
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          If PatternDirectory
            If FileSize(Root + PatternPath) <> -2
              Diagnostics::Error("Runtime-Cache-Verzeichnis fehlt: " + PatternPath)
              FreeJSON(JSON)
              ProcedureReturn #False
            EndIf
            PatternPath + "/"
          ElseIf FileSize(Root + PatternPath) < 0
            Diagnostics::Error("Runtime-Cache-Datei fehlt: " + PatternPath)
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          AddElement(RuntimeAllowlist())
          RuntimeAllowlist() = PatternPath
        Next
      EndIf
      If RuntimeCacheEnabled And ListSize(RuntimeAllowlist()) = 0
        Diagnostics::Error("runtimeCache.enabled erfordert mindestens einen expliziten allowlist-Pfad.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
    EndIf

    ManagedArray = GetJSONMember(RootValue, "managedResources")
    If ManagedArray
      If JSONType(ManagedArray) <> #PB_JSON_Array
        Diagnostics::Error("managedResources muss ein Array sein.")
        FreeJSON(JSON)
        ProcedureReturn #False
      EndIf
      For I = 0 To JSONArraySize(ManagedArray) - 1
        ManagedItem = GetJSONElement(ManagedArray, I)
        If JSONType(ManagedItem) <> #PB_JSON_Object
          Diagnostics::Error("Jeder managedResources-Eintrag muss ein Objekt sein.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        SourcePath = GetString(ManagedItem, "source")
        TargetPath = FileSystem::Relative(GetString(ManagedItem, "target"))
        Value = GetJSONMember(ManagedItem, "offline")
        If TargetPath = "" Or Not Value Or JSONType(Value) <> #PB_JSON_Boolean
          Diagnostics::Error("managedResources benoetigt target und ein boolesches offline-Feld.")
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        If Not FileSystem::SafeTarget(Root + TargetPath)
          Diagnostics::Error("Unsicherer Ressourcen-Zielpfad: " + TargetPath)
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        If LCase(TargetPath) = LCase(Entry) Or LCase(TargetPath) = "manifest.webmanifest" Or LCase(TargetPath) = "pwa-register.js" Or LCase(TargetPath) = "sw.js" Or Left(LCase(TargetPath), 12) = ".pwa-backup/"
          Diagnostics::Error("Ressourcenziel kollidiert mit einer Toolkit-Datei: " + TargetPath)
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        If FindManaged(TargetPath) >= 0
          Diagnostics::Error("Mehrdeutiger Ressourcen-Zielpfad: " + TargetPath)
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
        AddElement(Managed())
        Managed()\Target = TargetPath
        Managed()\Offline = GetJSONBoolean(Value)
        Managed()\ExtraJSON = CaptureManagedExtras(ManagedItem)
        Value = GetJSONMember(ManagedItem, "overwrite")
        If Value
          If JSONType(Value) <> #PB_JSON_Boolean
            Diagnostics::Error("managedResources.overwrite muss boolean sein.")
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          Managed()\Overwrite = GetJSONBoolean(Value)
        EndIf
        If SourcePath <> ""
          If Mid(SourcePath, 2, 2) = ":\"
            SourceAbsolute = FileSystem::Absolute(SourcePath)
          Else
            SourceAbsolute = FileSystem::Absolute(GetPathPart(Config) + SourcePath)
          EndIf
          If SourceAbsolute = "" Or Not FileSystem::SafePath(SourceAbsolute) Or FileSize(SourceAbsolute) < 0
            Diagnostics::Error("Verwaltete Quelldatei fehlt oder ist unsicher: " + SourcePath)
            FreeJSON(JSON)
            ProcedureReturn #False
          EndIf
          Managed()\Source = SourceAbsolute
        ElseIf FileSize(Root + TargetPath) < 0 Or Not FileSystem::SafePath(Root + TargetPath)
          Diagnostics::Error("Vorhandene App-Ressource fehlt oder ist unsicher: " + TargetPath)
          FreeJSON(JSON)
          ProcedureReturn #False
        EndIf
      Next
    EndIf

    SortList(Resources(), #PB_Sort_Ascending)
    SortList(Excluded(), #PB_Sort_Ascending)
    SortList(Directories(), #PB_Sort_Ascending)
    SortList(RuntimeAllowlist(), #PB_Sort_Ascending)
    SortStructuredList(Managed(), #PB_Sort_Ascending, OffsetOf(ManagedResource\Target), #PB_String)
    ConfigPath = Config
    ConfigData = JSON
    ProcedureReturn #True
  EndProcedure

  ; Serialize resource exclusions as JSON.
  Procedure.s ExcludedJSON()
    Protected J.i = CreateJSON(#PB_Any), A.i = SetJSONArray(JSONValue(J)), Result.s
    NewMap Seen.i()
    ForEach Excluded()
      SetJSONString(AddJSONElement(A), "./" + ReplaceString(Excluded(), "\", "/"))
      AddMapElement(Seen(), LCase(Excluded()))
    Next
    ForEach Managed()
      If Not Managed()\Offline And Not FindMapElement(Seen(), LCase(Managed()\Target))
        SetJSONString(AddJSONElement(A), "./" + ReplaceString(Managed()\Target, "\", "/"))
        AddMapElement(Seen(), LCase(Managed()\Target))
      EndIf
    Next
    Result = ComposeJSON(J)
    FreeJSON(J)
    ProcedureReturn Result
  EndProcedure

  ; Serialize the runtime cache allowlist.
  Procedure.s RuntimeAllowlistJSON()
    Protected J.i = CreateJSON(#PB_Any), A.i = SetJSONArray(JSONValue(J)), Result.s
    ForEach RuntimeAllowlist()
      SetJSONString(AddJSONElement(A), "./" + ReplaceString(RuntimeAllowlist(), "\", "/"))
    Next
    Result = ComposeJSON(J)
    FreeJSON(J)
    ProcedureReturn Result
  EndProcedure

  ; Serialize cache settings.
  Procedure.s CacheSettingsJSON()
    Protected J.i = CreateJSON(#PB_Any), Object.i = SetJSONObject(JSONValue(J)), Result.s
    SetJSONBoolean(AddJSONMember(Object, "runtimeCacheEnabled"), RuntimeCacheEnabled)
    SetJSONInteger(AddJSONMember(Object, "runtimeCacheMaxEntries"), RuntimeCacheMaxEntries)
    SetJSONQuad(AddJSONMember(Object, "runtimeCacheMaxBytes"), RuntimeCacheMaxBytes)
    SetJSONString(AddJSONMember(Object, "runtimeCacheAllowlist"), RuntimeAllowlistJSON())
    SetJSONBoolean(AddJSONMember(Object, "navigationFallback"), NavigationFallback)
    Result = ComposeJSON(J)
    FreeJSON(J)
    ProcedureReturn Result
  EndProcedure

  ; Check whether a path matches an exclusion.
  Procedure.i IsExcluded(Path.s)
    ForEach Excluded()
      If LCase(Path) = LCase(Excluded()) Or (Right(Excluded(), 1) = "\" And Left(LCase(Path), Len(Excluded())) = LCase(Excluded()))
        ProcedureReturn #True
      EndIf
    Next
    ForEach Managed()
      If Not Managed()\Offline And LCase(Path) = LCase(Managed()\Target)
        ProcedureReturn #True
      EndIf
    Next
    ProcedureReturn #False
  EndProcedure
EndModule

; Generate configured application icons.
Module IconGenerator
  ; ===== Internal Procedures =====

  ; Convert a hexadecimal color to a native color value.
  Procedure.i ColorFromHex(Color.s)
    If Len(Color) <> 7 Or Left(Color, 1) <> "#"
      ProcedureReturn RGB(255, 255, 255)
    EndIf
    ProcedureReturn RGB(Val("$" + Mid(Color, 2, 2)), Val("$" + Mid(Color, 4, 2)), Val("$" + Mid(Color, 6, 2)))
  EndProcedure

  ; ===== Public Procedures =====

  ; Generate a scaled PNG icon using the configured background and margin.
  Procedure.i Generate(Source.s, Destination.s, Size.i, MarginPercent.i, BackgroundMode.s, BackgroundColor.s, Maskable.i)
    Protected SourceImage.i, OutputImage.i, SourceWidth.i, SourceHeight.i, MaxSide.i
    Protected DrawWidth.i, DrawHeight.i, DrawX.i, DrawY.i, Background.i, Scale.d, Margin.i, Filled.i
    UsePNGImageDecoder()
    UsePNGImageEncoder()
    SourceImage = LoadImage(#PB_Any, Source)
    If Not SourceImage Or ImageFormat(SourceImage) <> #PB_ImagePlugin_PNG Or Size < 16 Or Size > 512
      If SourceImage
        FreeImage(SourceImage)
      EndIf
      ProcedureReturn #False
    EndIf
    SourceWidth = ImageWidth(SourceImage)
    SourceHeight = ImageHeight(SourceImage)
    If SourceWidth < 1 Or SourceHeight < 1
      FreeImage(SourceImage)
      ProcedureReturn #False
    EndIf
    If Maskable
      Margin = MarginPercent
      If Margin < 22
        Margin = 22
      EndIf
    Else
      Margin = 0
    EndIf
    MaxSide = Int(Size * (100 - 2 * Margin) / 100)
    If MaxSide < 1
      FreeImage(SourceImage)
      ProcedureReturn #False
    EndIf
    Scale = MaxSide / (SourceWidth * 1.0)
    If MaxSide / (SourceHeight * 1.0) < Scale
      Scale = MaxSide / (SourceHeight * 1.0)
    EndIf
    DrawWidth = Int(SourceWidth * Scale)
    DrawHeight = Int(SourceHeight * Scale)
    If DrawWidth < 1 : DrawWidth = 1 : EndIf
    If DrawHeight < 1 : DrawHeight = 1 : EndIf
    DrawX = (Size - DrawWidth) / 2
    DrawY = (Size - DrawHeight) / 2
    If Not ResizeImage(SourceImage, DrawWidth, DrawHeight, #PB_Image_Smooth)
      FreeImage(SourceImage)
      ProcedureReturn #False
    EndIf
    Background = RGB(255, 255, 255)
    If BackgroundMode = "theme"
      Background = ColorFromHex(Configuration::Theme)
    ElseIf BackgroundMode = "background"
      Background = ColorFromHex(Configuration::Background)
    ElseIf BackgroundMode = "custom"
      Background = ColorFromHex(BackgroundColor)
    ElseIf BackgroundMode = "transparent" And Not Maskable
      Background = RGBA(0, 0, 0, 0)
    ElseIf BackgroundMode = "transparent" And Maskable
      Background = ColorFromHex(Configuration::Background)
    EndIf
    OutputImage = CreateImage(#PB_Any, Size, Size, 32, Background)
    If Not OutputImage
      FreeImage(SourceImage)
      ProcedureReturn #False
    EndIf
    If StartDrawing(ImageOutput(OutputImage))
      If BackgroundMode = "transparent" And Not Maskable
        DrawingMode(#PB_2DDrawing_AlphaChannel)
        Box(0, 0, Size, Size, RGBA(0, 0, 0, 0))
      EndIf
      DrawingMode(#PB_2DDrawing_AlphaBlend)
      DrawImage(ImageID(SourceImage), DrawX, DrawY)
      StopDrawing()
      Filled = SaveImage(OutputImage, Destination, #PB_ImagePlugin_PNG)
    EndIf
    FreeImage(OutputImage)
    FreeImage(SourceImage)
    ProcedureReturn Bool(Filled And FileSize(Destination) > 0)
  EndProcedure

  ; Inspect an image for transparent pixels.
  Procedure.i HasTransparency(Path.s)
    Protected File.i, Size.q, *Data, Position.i, Length.i, ColorType.i, TypeName.s, I.i
    Size = FileSize(Path)
    If Size < 33 Or Size > 67108864
      ProcedureReturn #False
    EndIf
    File = ReadFile(#PB_Any, Path)
    If Not File
      ProcedureReturn #False
    EndIf
    *Data = AllocateMemory(Size)
    If Not *Data
      CloseFile(File)
      ProcedureReturn #False
    EndIf
    If ReadData(File, *Data, Size) <> Size
      FreeMemory(*Data)
      CloseFile(File)
      ProcedureReturn #False
    EndIf
    CloseFile(File)
    If PeekA(*Data) & $FF <> $89 Or PeekA(*Data + 1) & $FF <> $50 Or PeekA(*Data + 2) & $FF <> $4E Or PeekA(*Data + 3) & $FF <> $47
      FreeMemory(*Data)
      ProcedureReturn #False
    EndIf
    ColorType = PeekA(*Data + 25) & $FF
    If ColorType = 4 Or ColorType = 6
      FreeMemory(*Data)
      ProcedureReturn #True
    EndIf
    Position = 8
    While Position + 12 <= Size
      Length = ((PeekA(*Data + Position) & $FF) << 24) | ((PeekA(*Data + Position + 1) & $FF) << 16) | ((PeekA(*Data + Position + 2) & $FF) << 8) | (PeekA(*Data + Position + 3) & $FF)
      If Length < 0 Or Position + Length + 12 > Size
        Break
      EndIf
      TypeName = PeekS(*Data + Position + 4, 4, #PB_Ascii)
      If TypeName = "tRNS"
        FreeMemory(*Data)
        ProcedureReturn #True
      EndIf
      If TypeName = "IDAT"
        Break
      EndIf
      Position + Length + 12
    Wend
    FreeMemory(*Data)
    ProcedureReturn #False
  EndProcedure
EndModule

; Stage and publish managed assets.
Module Assets
  ; Staged output and recovery state for one managed asset.
  Structure AssetOutput
    Target.s
    Stage.s
    Backup.s
    HadOriginal.i
    Installed.i
    NoOp.i
  EndStructure
  Global NewList Outputs.AssetOutput()
  Global TempRoot.s

  ; ===== Internal Procedures =====

  ; Create or validate the required directory.
  Procedure.i EnsureDirectory(Path.s)
    Protected Clean.s = ReplaceString(Path, "\", "/"), Parent.s
    If Right(Clean, 1) = "/"
      Clean = Left(Clean, Len(Clean) - 1)
    EndIf
    If FileSize(Clean) = -2
      ProcedureReturn FileSystem::SafePath(Clean)
    EndIf
    Parent = GetPathPart(Clean)
    If Parent = "" Or Not EnsureDirectory(Parent)
      ProcedureReturn #False
    EndIf
    If CreateDirectory(Clean) Or FileSize(Clean) = -2
      ProcedureReturn FileSystem::SafePath(Clean)
    EndIf
    ProcedureReturn #False
  EndProcedure

  ; Register a planned asset output.
  Procedure.i AddOutput(Target.s, Source.s, GeneratedKey.s, Overwrite.i)
    Protected Index.i = ListSize(Outputs()), TargetFull.s = Configuration::Root + Target
    Protected Stage.s, ExpectedHash.s, ExistingHash.s, Size.i, IsMaskable.i
    ForEach Outputs()
      If LCase(Outputs()\Target) = LCase(Target)
        Diagnostics::Error("Mehrdeutiges Ressourcen-Ziel: " + Target)
        ProcedureReturn #False
      EndIf
    Next
    If Not FileSystem::SafeTarget(TargetFull)
      Diagnostics::Error("Unsicherer Ressourcen-Zielpfad: " + Target)
      ProcedureReturn #False
    EndIf
    Stage = TempRoot + Str(Index) + ".stage"
    If GeneratedKey <> ""
      Select GeneratedKey
        Case "icon192" : Size = 192
        Case "icon512" : Size = 512
        Case "maskable512" : Size = 512 : IsMaskable = #True
        Case "appleTouchIcon" : Size = 180
        Case "favicon32" : Size = 32
        Case "favicon16" : Size = 16
        Default
          Diagnostics::Error("Unbekannte erzeugte Icon-Variante: " + GeneratedKey)
          ProcedureReturn #False
      EndSelect
      If Not IconGenerator::Generate(Source, Stage, Size, Configuration::IconMargin, Configuration::IconBackgroundMode, Configuration::IconBackground, IsMaskable)
        Diagnostics::Error("Icon konnte nicht erzeugt werden: " + Target)
        ProcedureReturn #False
      EndIf
    ElseIf Not CopyFile(Source, Stage)
      Diagnostics::Error("Verwaltete Ressource konnte nicht vorbereitet werden: " + Source)
      ProcedureReturn #False
    EndIf
    If FileSize(TargetFull) >= 0
      UseSHA2Fingerprint()
      ExpectedHash = FileFingerprint(Stage, #PB_Cipher_SHA2, 256)
      ExistingHash = FileFingerprint(TargetFull, #PB_Cipher_SHA2, 256)
      If ExpectedHash <> "" And ExpectedHash = ExistingHash
        AddElement(Outputs())
        Outputs()\Target = Target
        Outputs()\Stage = Stage
        Outputs()\NoOp = #True
        ProcedureReturn #True
      EndIf
      If Not Overwrite
        DeleteFile(Stage)
        Diagnostics::Error("Zieldatei existiert bereits und ist nicht zur Ersetzung freigegeben: " + Target)
        ProcedureReturn #False
      EndIf
      CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      If GetFileAttributes_(TargetFull) & #PB_FileSystem_ReadOnly
        DeleteFile(Stage)
        Diagnostics::Error("Zieldatei ist schreibgeschuetzt: " + Target)
        ProcedureReturn #False
      EndIf
      CompilerEndIf
    ElseIf FileSize(TargetFull) = -2
      DeleteFile(Stage)
      Diagnostics::Error("Ressourcenziel ist ein Verzeichnis statt einer Datei: " + Target)
      ProcedureReturn #False
    EndIf
    AddElement(Outputs())
    Outputs()\Target = Target
    Outputs()\Stage = Stage
    Outputs()\Backup = TempRoot + Str(Index) + ".backup"
    ProcedureReturn #True
  EndProcedure

  ; ===== Public Procedures =====

  ; Prepare the managed asset output plan.
  Procedure.i Plan()
    Protected Source.s, Target.s, Key.s
    Cleanup()
    ClearList(Outputs())
    TempRoot = Configuration::Root + ".pwa-stage-" + Str(Date()) + "-" + Str(Random(2147483647)) + "/"
    If Not CreateDirectory(TempRoot)
      Diagnostics::Error("Temporarer Arbeitsordner fuer Ressourcen kann nicht erstellt werden.")
      TempRoot = ""
      ProcedureReturn #False
    EndIf
    ForEach Configuration::Managed()
      If Configuration::Managed()\Source <> ""
        If Not AddOutput(Configuration::Managed()\Target, Configuration::Managed()\Source, "", Configuration::Managed()\Overwrite)
          Cleanup()
          ProcedureReturn #False
        EndIf
      EndIf
      If Configuration::Managed()\Offline
        If Not Configuration::AddResourceFrom(Configuration::Managed()\Target, "managed", #True)
          Cleanup()
          ProcedureReturn #False
        EndIf
      EndIf
    Next
    ForEach Configuration::GeneratedIcons()
      Key = Configuration::GeneratedIcons()
      Select Key
        Case "icon192" : Target = Configuration::Icon192
        Case "icon512" : Target = Configuration::Icon512
        Case "maskable512" : Target = Configuration::IconMaskable512
        Case "appleTouchIcon" : Target = Configuration::AppleTouchIcon
        Case "favicon32" : Target = Configuration::Favicon32
        Case "favicon16" : Target = Configuration::Favicon16
      EndSelect
      If Target = "" Or Not AddOutput(Target, Configuration::IconSource, Key, Configuration::IconOverwrite)
        Cleanup()
        ProcedureReturn #False
      EndIf
      If Not Configuration::AddResourceFrom(Target, "icon-generated", #True)
        Cleanup()
        ProcedureReturn #False
      EndIf
    Next
    ProcedureReturn #True
  EndProcedure

  ; Check whether an asset output is planned.
  Procedure.i IsPlanned(Path.s)
    ForEach Outputs()
      If LCase(Outputs()\Target) = LCase(Path)
        ProcedureReturn #True
      EndIf
    Next
    ProcedureReturn #False
  EndProcedure

  ; Resolve the source of a planned resource.
  Procedure.s SourceFor(Path.s)
    ForEach Outputs()
      If LCase(Outputs()\Target) = LCase(Path)
        ProcedureReturn Outputs()\Stage
      EndIf
    Next
    ProcedureReturn Configuration::ManagedSource(Path)
  EndProcedure

  ; Determine the size of a planned resource.
  Procedure.q SizeFor(Path.s)
    Protected Source.s = SourceFor(Path)
    If Source <> ""
      ProcedureReturn FileSize(Source)
    EndIf
    ProcedureReturn FileSize(Configuration::Root + Path)
  EndProcedure

  ; Apply the planned asset changes.
  Procedure.i Apply()
    Protected Parent.s, TargetFull.s
    ForEach Outputs()
      If Outputs()\NoOp
        Continue
      EndIf
      TargetFull = Configuration::Root + Outputs()\Target
      Parent = GetPathPart(TargetFull)
      If Not EnsureDirectory(Parent)
        Diagnostics::Error("Zielverzeichnis kann nicht erstellt werden: " + Parent)
        Rollback()
        ProcedureReturn #False
      EndIf
      If FileSize(TargetFull) >= 0
        If Not CopyFile(TargetFull, Outputs()\Backup)
          Diagnostics::Error("Vorhandene verwaltete Datei kann nicht gesichert werden: " + Outputs()\Target)
          Rollback()
          ProcedureReturn #False
        EndIf
        Outputs()\HadOriginal = #True
      EndIf
      If Not FileSystem::ReplaceFile(Outputs()\Stage, TargetFull)
        Diagnostics::Error("Verwaltete Datei kann nicht bereitgestellt werden: " + Outputs()\Target)
        Rollback()
        ProcedureReturn #False
      EndIf
      Outputs()\Installed = #True
    Next
    ProcedureReturn #True
  EndProcedure

  ; Restore assets after a failed operation.
  Procedure.i Rollback()
    Protected TargetFull.s, Ok.i = #True
    ForEach Outputs()
      If Outputs()\Installed
        TargetFull = Configuration::Root + Outputs()\Target
        If Outputs()\HadOriginal
          If Not FileSystem::ReplaceFile(Outputs()\Backup, TargetFull)
            Ok = #False
            Diagnostics::Error("Verwaltete Datei konnte nicht wiederhergestellt werden: " + Outputs()\Target)
          EndIf
        ElseIf Not DeleteFile(TargetFull)
          Ok = #False
          Diagnostics::Error("Neue verwaltete Datei konnte nicht entfernt werden: " + Outputs()\Target)
        EndIf
        Outputs()\Installed = #False
      EndIf
    Next
    ProcedureReturn Ok
  EndProcedure

  ; Remove temporary asset files.
  Procedure.i Cleanup()
    Protected Ok.i = #True
    ForEach Outputs()
      If Outputs()\Stage <> "" And FileSize(Outputs()\Stage) >= 0
        If Not DeleteFile(Outputs()\Stage)
          Ok = #False
        EndIf
      EndIf
      If Outputs()\Backup <> "" And FileSize(Outputs()\Backup) >= 0
        If Not DeleteFile(Outputs()\Backup)
          Ok = #False
        EndIf
      EndIf
    Next
    If TempRoot <> ""
      CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      If Not RemoveDirectory_(Left(TempRoot, Len(TempRoot) - 1))
        Ok = #False
      EndIf
      CompilerElse
      Protected *PathBytes = AllocateMemory(StringByteLength(Left(TempRoot, Len(TempRoot) - 1), #PB_UTF8) + 1)
      If Not *PathBytes
        Ok = #False
      Else
        PokeS(*PathBytes, Left(TempRoot, Len(TempRoot) - 1), -1, #PB_UTF8)
        If PWA_RemoveDirectory(*PathBytes) <> 0
          Ok = #False
        EndIf
        FreeMemory(*PathBytes)
      EndIf
      CompilerEndIf
    EndIf
    ClearList(Outputs())
    TempRoot = ""
    ProcedureReturn Ok
  EndProcedure

  ; Finalize the asset transaction.
  Procedure.i Commit()
    ForEach Outputs()
      Outputs()\Installed = #False
    Next
    ProcedureReturn Cleanup()
  EndProcedure
EndModule

; Serialize builds targeting the same export.
Module BuildLock
  Global Handle.i = -1
  Global LockPath.s

  ; ===== Public Procedures =====

  ; Acquire the build lock.
  Procedure.i Acquire()
    Protected Hash.s, *PathBytes
    If Handle <> -1
      ProcedureReturn #True
    EndIf
    UseSHA2Fingerprint()
    Hash = LCase(StringFingerprint(LCase(Configuration::Root), #PB_Cipher_SHA2, 256, #PB_UTF8))
    LockPath = GetTemporaryDirectory() + "SpiderBasic-PWA-" + Hash + ".lock"
    CompilerIf #PB_Compiler_OS = #PB_OS_Windows
    Handle = CreateFile_(LockPath, $00010000 | $40000000, 0, 0, 1, $04000000 | $80, 0)
    If Handle = -1
      Diagnostics::Error("Ein Build fuer dieses Exportverzeichnis laeuft bereits oder die Build-Sperre kann nicht gesetzt werden.")
      ProcedureReturn #False
    EndIf
    CompilerElse
    *PathBytes = AllocateMemory(StringByteLength(LockPath, #PB_UTF8) + 1)
    If Not *PathBytes
      Diagnostics::Error("Build-Sperre kann nicht vorbereitet werden.")
      ProcedureReturn #False
    EndIf
    PokeS(*PathBytes, LockPath, -1, #PB_UTF8)
    CompilerIf #PB_Compiler_OS = #PB_OS_Linux
      Handle = PWA_Open(*PathBytes, $42, $180)
    CompilerElse
      Handle = PWA_Open(*PathBytes, $202, $180)
    CompilerEndIf
    FreeMemory(*PathBytes)
    If Handle < 0 Or PWA_Flock(Handle, 6) <> 0
      If Handle >= 0
        PWA_Close(Handle)
        Handle = -1
      EndIf
      Diagnostics::Error("Build-Sperre kann nicht geöffnet werden.")
      ProcedureReturn #False
    EndIf
    CompilerEndIf
    ProcedureReturn #True
  EndProcedure

  ; Release the build lock.
  Procedure.i Release()
    If Handle <> -1
      CompilerIf #PB_Compiler_OS = #PB_OS_Windows
      CloseHandle_(Handle)
      CompilerElse
      PWA_Close(Handle)
      CompilerEndIf
      Handle = -1
    EndIf
    ProcedureReturn #True
  EndProcedure
EndModule

; Integrate PWA links into the entry document.
Module HTMLIntegration
  ; ===== Public Procedures =====

  ; Prepare the HTML integration block.
  Procedure.i Prepare(*Text.String)
    Protected StartMarker.s = "<!-- SB-PWA-TOOLKIT START -->"
    Protected EndMarker.s = "<!-- SB-PWA-TOOLKIT END -->"
    Protected Start.i, Finish.i, Head.i, Block.s
    If Not FileSystem::ReadUTF8(Configuration::Root + Configuration::Entry, *Text)
      Diagnostics::Error("HTML-Datei ist nicht lesbares UTF-8.")
      ProcedureReturn #False
    EndIf
    If Not FindString(LCase(*Text\s), "spidercheckbrowser") Or Not FindString(LCase(*Text\s), "spider.nbmodules")
      Diagnostics::Error("HTML ist kein erkannter SpiderBasic-4.00-Webexport.")
      ProcedureReturn #False
    EndIf
    Start = FindString(*Text\s, StartMarker)
    Finish = FindString(*Text\s, EndMarker)
    If (Start = 0 And Finish <> 0) Or (Start <> 0 And (Finish < Start Or FindString(*Text\s, StartMarker, Start + 1) Or FindString(*Text\s, EndMarker, Finish + 1)))
      Diagnostics::Error("HTML-Markierungen sind unvollstaendig oder mehrfach vorhanden.")
      ProcedureReturn #False
    EndIf
    If Start
      *Text\s = Left(*Text\s, Start - 1) + Mid(*Text\s, Finish + Len(EndMarker))
    EndIf
    Head = FindString(LCase(*Text\s), "<head>")
    If Not Head Or FindString(LCase(*Text\s), "<head>", Head + 1) Or FindString(LCase(*Text\s), "<base")
      Diagnostics::Error("HTML benoetigt genau ein <head> und darf kein <base> enthalten.")
      ProcedureReturn #False
    EndIf
    Block = StartMarker + #LF$ + "<link rel=" + Chr(34) + "manifest" + Chr(34) + " href=" + Chr(34) + "manifest.webmanifest" + Chr(34) + ">" + #LF$
    If Configuration::AppleTouchIcon <> ""
      Block + "<link rel=" + Chr(34) + "apple-touch-icon" + Chr(34) + " href=" + Chr(34) + "./" + ReplaceString(Configuration::AppleTouchIcon, "\", "/") + Chr(34) + ">" + #LF$
    EndIf
    If Configuration::Favicon32 <> ""
      Block + "<link rel=" + Chr(34) + "icon" + Chr(34) + " type=" + Chr(34) + "image/png" + Chr(34) + " sizes=" + Chr(34) + "32x32" + Chr(34) + " href=" + Chr(34) + "./" + ReplaceString(Configuration::Favicon32, "\", "/") + Chr(34) + ">" + #LF$
    EndIf
    If Configuration::Favicon16 <> ""
      Block + "<link rel=" + Chr(34) + "icon" + Chr(34) + " type=" + Chr(34) + "image/png" + Chr(34) + " sizes=" + Chr(34) + "16x16" + Chr(34) + " href=" + Chr(34) + "./" + ReplaceString(Configuration::Favicon16, "\", "/") + Chr(34) + ">" + #LF$
    EndIf
    Block + "<meta name=" + Chr(34) + "theme-color" + Chr(34) + " content=" + Chr(34) + Configuration::Theme + Chr(34) + ">" + #LF$
    Block + "<script src=" + Chr(34) + "pwa-register.js" + Chr(34) + "></script>" + #LF$ + EndMarker
    *Text\s = Left(*Text\s, Head + 5) + Block + Mid(*Text\s, Head + 6)
    ProcedureReturn #True
  EndProcedure
EndModule

; Discover local resources for the offline cache.
Module ResourceDiscovery
  Global ScannedFiles.i

  ; ===== Internal Procedures =====

  ; Record a resource discovery warning.
  Procedure AddWarning(Message.s)
    ForEach Configuration::DiscoveryWarnings()
      If Configuration::DiscoveryWarnings() = Message
        ProcedureReturn
      EndIf
    Next
    AddElement(Configuration::DiscoveryWarnings())
    Configuration::DiscoveryWarnings() = Message
  EndProcedure

  ; Record an external resource origin.
  Procedure AddExternalOrigin(URL.s)
    Protected Value.s = URL, Authority.s, Host.s, Start.i, Finish.i, Index.i
    If Left(Value, 2) = "//"
      Value = "https:" + Value
    EndIf
    Start = FindString(Value, "://")
    If Not Start
      ProcedureReturn
    EndIf
    Authority = Mid(Value, Start + 3)
    Finish = FindString(Authority, "/")
    If Finish
      Authority = Left(Authority, Finish - 1)
    EndIf
    If FindString(Authority, "@")
      Authority = StringField(Authority, CountString(Authority, "@") + 1, "@")
    EndIf
    Host = LCase(StringField(Authority, 1, ":"))
    If Host = ""
      ProcedureReturn
    EndIf
    ForEach Configuration::ExternalOrigins()
      If LCase(Configuration::ExternalOrigins()) = Host
        ProcedureReturn
      EndIf
    Next
    AddElement(Configuration::ExternalOrigins())
    Configuration::ExternalOrigins() = Host
  EndProcedure

  ; Reject control characters in URL text.
  Procedure.i HasURLControlCharacters(Value.s)
    Protected Index.i, Code.i
    For Index = 1 To Len(Value)
      Code = Asc(Mid(Value, Index, 1))
      If Code < 32 Or Code = 127
        ProcedureReturn #True
      EndIf
    Next
    ProcedureReturn #False
  EndProcedure

  ; Decode a URL path while preserving literal plus signs and rejecting separators.
  Procedure.s DecodeURLPath(Value.s)
    Protected Encoded.s, Decoded.s, Character.s, Pair.s
    Protected Index.i, Code.i
    For Index = 1 To Len(Value)
      Character = Mid(Value, Index, 1)
      If Character = "%"
        If Index + 2 > Len(Value)
          ProcedureReturn ""
        EndIf
        Pair = UCase(Mid(Value, Index + 1, 2))
        If FindString("0123456789ABCDEF", Mid(Pair, 1, 1)) = 0 Or FindString("0123456789ABCDEF", Mid(Pair, 2, 1)) = 0 Or Pair = "2F" Or Pair = "5C"
          ProcedureReturn ""
        EndIf
        Encoded + Mid(Value, Index, 3)
        Index + 2
      ElseIf Character = "+"
        Encoded + "%2B"
      Else
        Code = Asc(Character)
        If Code < 32 Or Code = 127
          ProcedureReturn ""
        EndIf
        Encoded + Character
      EndIf
    Next
    Decoded = URLDecoder(Encoded, #PB_UTF8)
    If HasURLControlCharacters(Decoded)
      ProcedureReturn ""
    EndIf
    ProcedureReturn Decoded
  EndProcedure

  ; Resolve a reference URL path while retaining its original percent encoding.
  Procedure.s ResolveURLPath(BaseURLPath.s, RawPath.s)
    Protected Combined.s, Segment.s, DecodedSegment.s, Result.s
    Protected Index.i
    Protected NewList Segments.s()
    BaseURLPath = ReplaceString(BaseURLPath, "\", "/")
    If Left(BaseURLPath, 2) = "./"
      BaseURLPath = Mid(BaseURLPath, 3)
    EndIf
    RawPath = ReplaceString(RawPath, "\", "/")
    If Left(RawPath, 2) = "./"
      RawPath = Mid(RawPath, 3)
    EndIf
    Combined = GetPathPart(BaseURLPath) + RawPath
    If Combined = ""
      ProcedureReturn ""
    EndIf
    For Index = 1 To CountString(Combined, "/") + 1
      Segment = StringField(Combined, Index, "/")
      If Segment = ""
        ProcedureReturn ""
      EndIf
      DecodedSegment = DecodeURLPath(Segment)
      If DecodedSegment = ""
        ProcedureReturn ""
      EndIf
      Select DecodedSegment
        Case "."
        Case ".."
          If ListSize(Segments()) = 0
            ProcedureReturn ""
          EndIf
          LastElement(Segments())
          DeleteElement(Segments())
        Default
          AddElement(Segments())
          Segments() = Segment
      EndSelect
    Next
    ForEach Segments()
      If Result <> ""
        Result + "/"
      EndIf
      Result + Segments()
    Next
    ProcedureReturn Result
  EndProcedure

  ; Resolve a local reference to both its physical path and browser URL.
  Procedure.s ResolveLocalPath(BasePath.s, BaseURLPath.s, Reference.s, *RequestURL.String)
    Protected Raw.s = Trim(Reference), RawPath.s, Query.s, Decoded.s, Full.s
    Protected Root.s = Configuration::Root, URLPath.s
    Protected QueryAt.i, FragmentAt.i
    If *RequestURL
      *RequestURL\s = ""
    EndIf
    If Raw = "" Or Left(Raw, 1) = "#" Or Left(LCase(Raw), 5) = "data:" Or Left(LCase(Raw), 5) = "blob:" Or Left(LCase(Raw), 11) = "javascript:"
      ProcedureReturn ""
    EndIf
    If Left(LCase(Raw), 7) = "http://" Or Left(LCase(Raw), 8) = "https://" Or Left(Raw, 2) = "//"
      AddExternalOrigin(Raw)
      ProcedureReturn ""
    EndIf
    If Len(Raw) > 8192 Or HasURLControlCharacters(Raw)
      AddWarning("Referenz ist zu lang oder enthaelt unzulaessige Steuerzeichen.")
      ProcedureReturn ""
    EndIf
    If Left(Raw, 1) = "/" Or Left(Raw, 1) = "\"
      AddWarning("Origin-absolute Referenz liegt ausserhalb des Export-Scope.")
      ProcedureReturn ""
    EndIf
    FragmentAt = FindString(Raw, "#")
    If FragmentAt
      Raw = Left(Raw, FragmentAt - 1)
    EndIf
    QueryAt = FindString(Raw, "?")
    If QueryAt
      Query = Mid(Raw, QueryAt)
      Raw = Left(Raw, QueryAt - 1)
    EndIf
    RawPath = Raw
    If RawPath = ""
      Decoded = FileSystem::Relative(BasePath)
      URLPath = ReplaceString(BaseURLPath, "\", "/")
      If Left(URLPath, 2) = "./"
        URLPath = Mid(URLPath, 3)
      EndIf
    Else
      Decoded = DecodeURLPath(RawPath)
      If Decoded = ""
        AddWarning("Referenz enthaelt eine ungueltige URL-Kodierung oder einen kodierten Pfadtrenner.")
        ProcedureReturn ""
      EndIf
      URLPath = ResolveURLPath(BaseURLPath, RawPath)
    EndIf
    If Decoded = "" Or URLPath = ""
      AddWarning("Referenz konnte nicht sicher auf den Export-Scope abgebildet werden.")
      ProcedureReturn ""
    EndIf
    If RawPath <> ""
      Full = FileSystem::Absolute(Root + GetPathPart(BasePath) + Decoded)
    Else
      Full = FileSystem::Absolute(Root + BasePath)
    EndIf
    Root = ReplaceString(Root, "\", "/")
    Full = ReplaceString(Full, "\", "/")
    If Full = "" Or LCase(Left(Full, Len(Root))) <> LCase(Root) Or Len(Full) <= Len(Root)
      AddWarning("Referenz konnte nicht sicher auf den Export-Scope abgebildet werden.")
      ProcedureReturn ""
    EndIf
    RawPath = Mid(Full, Len(Root) + 1)
    Decoded = FileSystem::Relative(RawPath)
    If Decoded = ""
      AddWarning("Referenz konnte nicht sicher auf den Export-Scope abgebildet werden.")
      ProcedureReturn ""
    EndIf
    If *RequestURL
      *RequestURL\s = "./" + URLPath + Query
    EndIf
    ProcedureReturn Decoded
  EndProcedure

  ; Add a unique URL for a physical resource.
  Procedure.i AddRequest(Path.s, URL.s)
    If URL = ""
      ProcedureReturn #False
    EndIf
    ForEach Configuration::ResourceRequests()
      If LCase(Configuration::ResourceRequests()\Path) = LCase(Path) And Configuration::ResourceRequests()\URL = URL
        ProcedureReturn #True
      EndIf
    Next
    If ListSize(Configuration::ResourceRequests()) >= 10000
      Diagnostics::Error("Der Ressourcenplan enthaelt mehr als 10000 Anforderungs-URLs.")
      ProcedureReturn #False
    EndIf
    AddElement(Configuration::ResourceRequests())
    Configuration::ResourceRequests()\Path = Path
    Configuration::ResourceRequests()\URL = URL
    ProcedureReturn #True
  EndProcedure

  ; Register a discovered resource reference and its browser request URL.
  Procedure.i AddReference(BasePath.s, BaseURLPath.s, Reference.s, Required.i)
    Protected RequestURL.String, Path.s = ResolveLocalPath(BasePath, BaseURLPath, Reference, @RequestURL)
    Protected FoundResource.i
    If Path = ""
      ProcedureReturn #True
    EndIf
    If LCase(Path) = LCase(Configuration::Entry) Or LCase(Path) = "manifest.webmanifest" Or LCase(Path) = "pwa-register.js" Or LCase(Path) = "sw.js"
      ProcedureReturn #True
    EndIf
    If Not Required And (Not FileSystem::SafePath(Configuration::Root + Path) Or FileSize(Configuration::Root + Path) < 0)
      AddWarning("Statische Referenz fehlt oder ist nicht lesbar: " + Path)
      ProcedureReturn #True
    EndIf
    If Not Configuration::AddResourceFrom(Path, "static", Required)
      ProcedureReturn #False
    EndIf
    ForEach Configuration::Resources()
      If LCase(Configuration::Resources()) = LCase(Path)
        FoundResource = #True
        Break
      EndIf
    Next
    If FoundResource
      If Not AddRequest(Path, "./" + ReplaceString(Path, "\", "/"))
        ProcedureReturn #False
      EndIf
      If Not AddRequest(Path, RequestURL\s)
        ProcedureReturn #False
      EndIf
    EndIf
    ProcedureReturn #True
  EndProcedure

  ; Scan text for resource references.
  Procedure.i ScanText(BasePath.s, BaseURLPath.s, Text.s, Required.i)
    Protected Lower.s = LCase(Text), Markers.s, TextLength.i = Len(Text)
    Protected Marker.s, Value.s, Srcset.s, Candidate.s, Quote.s, Character.s
    Protected MarkerIndex.i, Start.i, Position.i, Finish.i, Cursor.i, CandidateIndex.i
    Select LCase(GetExtensionPart(BasePath))
      Case "html", "htm"
        Markers = "src=|srcset=|href="
      Case "css"
        Markers = "url(|@import "
      Case "js", "mjs"
        Markers = "importscripts(|fetch(|import(|new url(|new worker("
      Default
        ProcedureReturn #True
    EndSelect
    For MarkerIndex = 1 To CountString(Markers, "|") + 1
      Marker = StringField(Markers, MarkerIndex, "|")
      Start = 1
      Repeat
        Position = FindString(Lower, Marker, Start)
        If Position = 0
          Break
        EndIf
        Cursor = Position + Len(Marker)
        While Cursor <= TextLength And FindString(" " + #TAB$ + #CR$ + #LF$, Mid(Text, Cursor, 1))
          Cursor + 1
        Wend
        If Marker = "@import " And Left(LCase(Mid(Text, Cursor, 4)), 4) = "url("
          Start = Cursor + 4
          Continue
        EndIf
        Quote = Mid(Text, Cursor, 1)
        If Quote = Chr(34) Or Quote = "'"
          Cursor + 1
          Finish = FindString(Text, Quote, Cursor)
          If Finish
            Value = Mid(Text, Cursor, Finish - Cursor)
            Start = Finish + 1
          Else
            Start = Cursor + 1
            Continue
          EndIf
        Else
          If Marker = "fetch(" Or Marker = "import(" Or Marker = "new url(" Or Marker = "new worker("
            AddWarning("Dynamische JavaScript-Referenz wurde nicht statisch aufgeloest.")
            Start = Cursor + 1
            Continue
          EndIf
          Finish = Cursor
          While Finish <= TextLength
            Character = Mid(Text, Finish, 1)
            If FindString(" " + #TAB$ + #CR$ + #LF$ + ")" + ";" + "," + ">", Character)
              Break
            EndIf
            Finish + 1
          Wend
          Value = Mid(Text, Cursor, Finish - Cursor)
          Start = Finish + 1
        EndIf
        If Value <> ""
          If Marker = "srcset="
            Srcset = Value
            For CandidateIndex = 1 To CountString(Value, ",") + 1
              Candidate = Trim(StringField(Srcset, CandidateIndex, ","))
              Candidate = StringField(Candidate, 1, " ")
              If Candidate <> "" And Not AddReference(BasePath, BaseURLPath, Candidate, Required)
                ProcedureReturn #False
              EndIf
            Next
          ElseIf Not AddReference(BasePath, BaseURLPath, Value, Required)
            ProcedureReturn #False
          EndIf
        EndIf
      ForEver
    Next
    ProcedureReturn #True
  EndProcedure

  ; Recursively discover resources in a directory.
  Procedure.i ScanDirectory(Path.s, Depth.i)
    Protected Directory.i, Name.s, Child.s, Full.s, Attributes.l, EntryType.i
    If Depth > 64
      Diagnostics::Error("Ressourcenverzeichnis ueberschreitet die maximale Verschachtelung.")
      ProcedureReturn #False
    EndIf
    Directory = ExamineDirectory(#PB_Any, Configuration::Root + Path, "*")
    If Not Directory
      Diagnostics::Error("Ressourcenverzeichnis kann nicht gelesen werden: " + Path)
      ProcedureReturn #False
    EndIf
    While NextDirectoryEntry(Directory)
      Name = DirectoryEntryName(Directory)
      If Name = "." Or Name = ".."
        Continue
      EndIf
      Child = Path + "/" + Name
      Full = Configuration::Root + Child
      If Not FileSystem::SafePath(Full)
        AddWarning("Reparse-Point oder unlesbarer Eintrag wurde ausgelassen.")
        Continue
      EndIf
      EntryType = DirectoryEntryType(Directory)
      If EntryType = #PB_DirectoryEntry_Directory
        If Not Configuration::IsExcluded(Child + "/")
          If Not ScanDirectory(Child, Depth + 1)
            FinishDirectory(Directory)
            ProcedureReturn #False
          EndIf
        EndIf
      ElseIf EntryType = #PB_DirectoryEntry_File
        If Not Configuration::IsExcluded(Child)
          ScannedFiles + 1
          If ScannedFiles > 10000
            FinishDirectory(Directory)
            Diagnostics::Error("Ressourcenverzeichnis enthaelt mehr als 10000 Dateien.")
            ProcedureReturn #False
          EndIf
          If Not Configuration::AddResourceFrom(Child, "directory", #True)
            FinishDirectory(Directory)
            ProcedureReturn #False
          EndIf
        EndIf
      EndIf
    Wend
    FinishDirectory(Directory)
    ProcedureReturn #True
  EndProcedure

  ; Check whether a resource is suitable for text scanning.
  Procedure.i IsTextResource(Path.s)
    Select LCase(GetExtensionPart(Path))
      Case "html", "htm", "js", "mjs", "css"
        ProcedureReturn #True
    EndSelect
    ProcedureReturn #False
  EndProcedure

  ; ===== Public Procedures =====

  ; Collect the resources required by the build.
  Procedure.i Collect(HTML.s)
    Protected Index.i, Path.s, BaseURLPath.s, Text.String
    Protected QueryAt.i
    ClearList(Configuration::MissingResources())
    ClearList(Configuration::ExternalOrigins())
    ClearList(Configuration::DiscoveryWarnings())
    ScannedFiles = 0
    AddWarning("Statische Analyse erkennt keine beliebigen Laufzeit- oder Feature-Abhaengigkeiten.")
    If Not Configuration::DiscoveryEnabled
      ProcedureReturn #True
    EndIf
    ForEach Configuration::Directories()
      If Not ScanDirectory(Configuration::Directories(), 1)
        ProcedureReturn #False
      EndIf
    Next
    ForEach Configuration::Resources()
      If Not AddRequest(Configuration::Resources(), "./" + ReplaceString(Configuration::Resources(), "\", "/"))
        ProcedureReturn #False
      EndIf
    Next
    If Configuration::StaticAnalysis And Not ScanText(Configuration::Entry, Configuration::Entry, HTML, #True)
      ProcedureReturn #False
    EndIf
    If Configuration::StaticAnalysis
      Index = 0
      While Index < ListSize(Configuration::ResourceRequests())
        SelectElement(Configuration::ResourceRequests(), Index)
        Path = Configuration::ResourceRequests()\Path
        BaseURLPath = Configuration::ResourceRequests()\URL
        QueryAt = FindString(BaseURLPath, "?")
        If QueryAt
          BaseURLPath = Left(BaseURLPath, QueryAt - 1)
        EndIf
        If Left(BaseURLPath, 2) = "./"
          BaseURLPath = Mid(BaseURLPath, 3)
        EndIf
        If Not Configuration::IsExcluded(Path) And IsTextResource(Path)
          If FileSystem::ReadUTF8(Configuration::Root + Path, @Text)
            If Not ScanText(Path, BaseURLPath, Text\s, #False)
              ProcedureReturn #False
            EndIf
          Else
            AddWarning("Textressource konnte nicht als UTF-8 fuer die statische Analyse gelesen werden.")
          EndIf
        EndIf
        Index + 1
      Wend
    EndIf
    SortList(Configuration::MissingResources(), #PB_Sort_Ascending)
    SortList(Configuration::ExternalOrigins(), #PB_Sort_Ascending)
    SortList(Configuration::DiscoveryWarnings(), #PB_Sort_Ascending)
    If ListSize(Configuration::Resources()) > 10000
      Diagnostics::Error("Der Ressourcenplan enthaelt mehr als 10000 Dateien.")
      ProcedureReturn #False
    EndIf
    ProcedureReturn #True
  EndProcedure

  ; Check whether required resources are missing.
  Procedure.i HasMissing()
    ForEach Configuration::MissingResources()
      If Not Assets::IsPlanned(Configuration::MissingResources())
        ProcedureReturn #True
      EndIf
    Next
    ProcedureReturn #False
  EndProcedure

  ; Serialize the resource discovery report.
  Procedure.s ReportJSON()
    Protected J.i = CreateJSON(#PB_Any), Root.i, Items.i, Item.i, Paths.i, Values.i
    Protected TotalBytes.q, Size.q, AutoCount.i, ManualCount.i, Result.s, Key.s, Source.s, DefaultURL.s
    Protected RequestURLs.i
    Root = SetJSONObject(JSONValue(J))
    SetJSONInteger(AddJSONMember(Root, "reportSchemaVersion"), 1)
    SetJSONBoolean(AddJSONMember(Root, "staticAnalysisEnabled"), Bool(Configuration::DiscoveryEnabled And Configuration::StaticAnalysis))
    SetJSONBoolean(AddJSONMember(Root, "runtimeCacheEnabled"), Configuration::RuntimeCacheEnabled)
    Items = SetJSONArray(AddJSONMember(Root, "resources"))
    ForEach Configuration::Resources()
      Key = LCase(Configuration::Resources())
      Source = ""
      If FindMapElement(Configuration::ResourceOrigins(), Key)
        Source = Configuration::ResourceOrigins()
      EndIf
      If FindString("," + Source + ",", ",static,") Or FindString("," + Source + ",", ",directory,")
        AutoCount + 1
      EndIf
      If FindString("," + Source + ",", ",manual,")
        ManualCount + 1
      EndIf
      Size = Assets::SizeFor(Configuration::Resources())
      If Size > 0
        TotalBytes + Size
      EndIf
      Item = SetJSONObject(AddJSONElement(Items))
      SetJSONString(AddJSONMember(Item, "path"), Configuration::Resources())
      SetJSONString(AddJSONMember(Item, "source"), Source)
      SetJSONQuad(AddJSONMember(Item, "bytes"), Size)
      RequestURLs = SetJSONArray(AddJSONMember(Item, "requestUrls"))
      DefaultURL = "./" + ReplaceString(Configuration::Resources(), "\", "/")
      SetJSONString(AddJSONElement(RequestURLs), DefaultURL)
      ForEach Configuration::ResourceRequests()
        If LCase(Configuration::ResourceRequests()\Path) = LCase(Configuration::Resources()) And Configuration::ResourceRequests()\URL <> DefaultURL
          SetJSONString(AddJSONElement(RequestURLs), Configuration::ResourceRequests()\URL)
        EndIf
      Next
    Next
    SetJSONInteger(AddJSONMember(Root, "resourceCount"), ListSize(Configuration::Resources()))
    SetJSONInteger(AddJSONMember(Root, "automaticResourceCount"), AutoCount)
    SetJSONInteger(AddJSONMember(Root, "manualResourceCount"), ManualCount)
    SetJSONQuad(AddJSONMember(Root, "totalResourceBytes"), TotalBytes)
    SetJSONInteger(AddJSONMember(Root, "runtimeCacheMaxEntries"), Configuration::RuntimeCacheMaxEntries)
    SetJSONQuad(AddJSONMember(Root, "runtimeCacheMaxBytes"), Configuration::RuntimeCacheMaxBytes)
    Paths = SetJSONArray(AddJSONMember(Root, "missingResources"))
    ForEach Configuration::MissingResources()
      SetJSONString(AddJSONElement(Paths), Configuration::MissingResources())
    Next
    Paths = SetJSONArray(AddJSONMember(Root, "externalOrigins"))
    ForEach Configuration::ExternalOrigins()
      SetJSONString(AddJSONElement(Paths), Configuration::ExternalOrigins())
    Next
    Values = SetJSONArray(AddJSONMember(Root, "warnings"))
    ForEach Configuration::DiscoveryWarnings()
      SetJSONString(AddJSONElement(Values), Configuration::DiscoveryWarnings())
    Next
    Result = ComposeJSON(J, #PB_JSON_PrettyPrint)
    FreeJSON(J)
    ProcedureReturn Result + #LF$
  EndProcedure
EndModule

; Generate the web app manifest.
Module Manifest
  ; ===== Public Procedures =====

  ; Generate the web app manifest.
  Procedure.s Create()
    Protected J.i = CreateJSON(#PB_Any), Root.i, Icons.i, Icon.i, Result.s
    Root = SetJSONObject(JSONValue(J))
    SetJSONInteger(AddJSONMember(Root, "x_spiderbasic_pwa_toolkit"), 1)
    SetJSONString(AddJSONMember(Root, "id"), "./")
    SetJSONString(AddJSONMember(Root, "name"), Configuration::Name)
    SetJSONString(AddJSONMember(Root, "short_name"), Configuration::ShortName)
    If Configuration::Description <> ""
      SetJSONString(AddJSONMember(Root, "description"), Configuration::Description)
    EndIf
    If Configuration::StartURL = ""
      SetJSONString(AddJSONMember(Root, "start_url"), "./" + ReplaceString(Configuration::Entry, "\", "/"))
    Else
      SetJSONString(AddJSONMember(Root, "start_url"), Configuration::StartURL)
    EndIf
    SetJSONString(AddJSONMember(Root, "scope"), Configuration::Scope)
    SetJSONString(AddJSONMember(Root, "display"), Configuration::Display)
    If Configuration::Orientation <> "" And Configuration::Orientation <> "any"
      SetJSONString(AddJSONMember(Root, "orientation"), Configuration::Orientation)
    EndIf
    SetJSONString(AddJSONMember(Root, "theme_color"), Configuration::Theme)
    SetJSONString(AddJSONMember(Root, "background_color"), Configuration::Background)
    Icons = SetJSONArray(AddJSONMember(Root, "icons"))
    Icon = SetJSONObject(AddJSONElement(Icons))
    SetJSONString(AddJSONMember(Icon, "src"), "./" + ReplaceString(Configuration::Icon192, "\", "/"))
    SetJSONString(AddJSONMember(Icon, "sizes"), "192x192")
    SetJSONString(AddJSONMember(Icon, "type"), "image/png")
    Icon = SetJSONObject(AddJSONElement(Icons))
    SetJSONString(AddJSONMember(Icon, "src"), "./" + ReplaceString(Configuration::Icon512, "\", "/"))
    SetJSONString(AddJSONMember(Icon, "sizes"), "512x512")
    SetJSONString(AddJSONMember(Icon, "type"), "image/png")
    If Configuration::IconMaskable512 <> ""
      Icon = SetJSONObject(AddJSONElement(Icons))
      SetJSONString(AddJSONMember(Icon, "src"), "./" + ReplaceString(Configuration::IconMaskable512, "\", "/"))
      SetJSONString(AddJSONMember(Icon, "sizes"), "512x512")
      SetJSONString(AddJSONMember(Icon, "type"), "image/png")
      SetJSONString(AddJSONMember(Icon, "purpose"), "maskable")
    EndIf
    Result = ComposeJSON(J, #PB_JSON_PrettyPrint)
    FreeJSON(J)
    ProcedureReturn Result + #LF$
  EndProcedure
EndModule

; Render the embedded worker and registration templates.
Module ServiceWorker
  ; Keep generated template bytes inside the published shared module.
  ; BEGIN GENERATED EMBEDDED WEB ASSETS
  DataSection
    ; phase1-register.js SHA-256: d95dfac1effec564af817a9c5e2b6b26646606e47b4c350261e8db02f3f83b66
    RegisterStart:
    Data.b $2F, $2A, $20, $53, $70, $69, $64, $65, $72, $42, $61, $73, $69, $63, $20, $50, $57, $41, $20, $54
    Data.b $6F, $6F, $6C, $6B, $69, $74, $20, $72, $65, $6C, $65, $61, $73, $65, $20, $31, $2E, $30, $2E, $30
    Data.b $20, $2A, $2F, $0D, $0A, $2F, $2F, $20, $70, $77, $61, $2D, $72, $65, $67, $69, $73, $74, $65, $72
    Data.b $2E, $6A, $73, $0D, $0A, $2F, $2F, $20, $43, $6F, $70, $79, $72, $69, $67, $68, $74, $20, $28, $63
    Data.b $29, $20, $32, $30, $32, $36, $20, $54, $68, $6F, $72, $73, $74, $65, $6E, $20, $48, $6F, $65, $70
    Data.b $70, $6E, $65, $72, $0D, $0A, $2F, $2F, $20, $53, $70, $69, $64, $65, $72, $42, $61, $73, $69, $63
    Data.b $20, $4D, $6F, $64, $75, $6C, $65, $20, $4C, $69, $63, $65, $6E, $73, $65, $20, $28, $53, $42, $4D
    Data.b $4C, $29, $20, $31, $2E, $30, $0D, $0A, $2F, $2F, $20, $53, $50, $44, $58, $2D, $4C, $69, $63, $65
    Data.b $6E, $73, $65, $2D, $49, $64, $65, $6E, $74, $69, $66, $69, $65, $72, $3A, $20, $4C, $69, $63, $65
    Data.b $6E, $73, $65, $52, $65, $66, $2D, $53, $42, $4D, $4C, $2D, $31, $2E, $30, $0D, $0A, $2F, $2F, $20
    Data.b $43, $6F, $6D, $6D, $65, $72, $63, $69, $61, $6C, $20, $61, $6E, $64, $20, $6E, $6F, $6E, $2D, $63
    Data.b $6F, $6D, $6D, $65, $72, $63, $69, $61, $6C, $20, $75, $73, $65, $20, $70, $65, $72, $6D, $69, $74
    Data.b $74, $65, $64, $3B, $20, $73, $74, $61, $6E, $64, $61, $6C, $6F, $6E, $65, $20, $72, $65, $73, $61
    Data.b $6C, $65, $20, $70, $72, $6F, $68, $69, $62, $69, $74, $65, $64, $2E, $0D, $0A, $2F, $2F, $20, $53
    Data.b $65, $65, $20, $4C, $49, $43, $45, $4E, $53, $45, $20, $66, $6F, $72, $20, $66, $75, $6C, $6C, $20
    Data.b $74, $65, $72, $6D, $73, $2E, $20, $43, $6F, $6E, $74, $61, $63, $74, $3A, $20, $54, $68, $6F, $72
    Data.b $73, $74, $65, $6E, $2E, $48, $6F, $65, $70, $70, $6E, $65, $72, $40, $6D, $61, $69, $6C, $62, $6F
    Data.b $78, $2E, $6F, $72, $67, $0D, $0A, $0D, $0A, $28, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20
    Data.b $20, $27, $75, $73, $65, $20, $73, $74, $72, $69, $63, $74, $27, $3B, $0D, $0A, $0D, $0A, $20, $20
    Data.b $63, $6F, $6E, $73, $74, $20, $41, $50, $50, $5F, $56, $45, $52, $53, $49, $4F, $4E, $20, $3D, $20
    Data.b $5F, $5F, $41, $50, $50, $5F, $56, $45, $52, $53, $49, $4F, $4E, $5F, $5F, $3B, $0D, $0A, $20, $20
    Data.b $63, $6F, $6E, $73, $74, $20, $42, $55, $49, $4C, $44, $45, $52, $5F, $56, $45, $52, $53, $49, $4F
    Data.b $4E, $20, $3D, $20, $27, $31, $2E, $30, $2E, $30, $27, $3B, $0D, $0A, $20, $20, $63, $6F, $6E, $73
    Data.b $74, $20, $51, $55, $45, $55, $45, $5F, $4C, $49, $4D, $49, $54, $20, $3D, $20, $31, $32, $38, $3B
    Data.b $0D, $0A, $20, $20, $63, $6F, $6E, $73, $74, $20, $52, $45, $41, $44, $59, $5F, $54, $49, $4D, $45
    Data.b $4F, $55, $54, $5F, $4D, $53, $20, $3D, $20, $31, $30, $30, $30, $30, $3B, $0D, $0A, $20, $20, $63
    Data.b $6F, $6E, $73, $74, $20, $53, $54, $41, $54, $55, $53, $5F, $54, $49, $4D, $45, $4F, $55, $54, $5F
    Data.b $4D, $53, $20, $3D, $20, $33, $30, $30, $30, $3B, $0D, $0A, $20, $20, $63, $6F, $6E, $73, $74, $20
    Data.b $61, $74, $74, $61, $63, $68, $65, $64, $52, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E
    Data.b $73, $20, $3D, $20, $6E, $65, $77, $20, $57, $65, $61, $6B, $53, $65, $74, $28, $29, $3B, $0D, $0A
    Data.b $20, $20, $63, $6F, $6E, $73, $74, $20, $73, $74, $61, $74, $65, $20, $3D, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $64, $69, $73, $70, $61, $74, $63, $68, $65, $72, $3A, $20, $6E, $75, $6C, $6C, $2C
    Data.b $0D, $0A, $20, $20, $20, $20, $65, $76, $65, $6E, $74, $49, $64, $73, $3A, $20, $7B, $7D, $2C, $0D
    Data.b $0A, $20, $20, $20, $20, $65, $72, $72, $6F, $72, $49, $64, $73, $3A, $20, $7B, $7D, $2C, $0D, $0A
    Data.b $20, $20, $20, $20, $71, $75, $65, $75, $65, $3A, $20, $5B, $5D, $2C, $0D, $0A, $20, $20, $20, $20
    Data.b $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $3A, $20, $6E, $75, $6C, $6C, $2C, $0D
    Data.b $0A, $20, $20, $20, $20, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $50, $72, $6F
    Data.b $6D, $69, $73, $65, $3A, $20, $6E, $75, $6C, $6C, $2C, $0D, $0A, $20, $20, $20, $20, $69, $6E, $69
    Data.b $74, $69, $61, $6C, $69, $7A, $65, $50, $72, $6F, $6D, $69, $73, $65, $3A, $20, $6E, $75, $6C, $6C
    Data.b $2C, $0D, $0A, $20, $20, $20, $20, $69, $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $64, $3A, $20
    Data.b $66, $61, $6C, $73, $65, $2C, $0D, $0A, $20, $20, $20, $20, $6F, $6E, $6C, $69, $6E, $65, $3A, $20
    Data.b $6E, $61, $76, $69, $67, $61, $74, $6F, $72, $2E, $6F, $6E, $4C, $69, $6E, $65, $2C, $0D, $0A, $20
    Data.b $20, $20, $20, $6F, $66, $66, $6C, $69, $6E, $65, $52, $65, $61, $64, $79, $3A, $20, $66, $61, $6C
    Data.b $73, $65, $2C, $0D, $0A, $20, $20, $20, $20, $6F, $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74
    Data.b $75, $73, $4B, $6E, $6F, $77, $6E, $3A, $20, $66, $61, $6C, $73, $65, $2C, $0D, $0A, $20, $20, $20
    Data.b $20, $63, $61, $63, $68, $65, $56, $65, $72, $73, $69, $6F, $6E, $3A, $20, $27, $27, $2C, $0D, $0A
    Data.b $20, $20, $20, $20, $69, $6E, $73, $74, $61, $6C, $6C, $50, $72, $6F, $6D, $70, $74, $3A, $20, $6E
    Data.b $75, $6C, $6C, $2C, $0D, $0A, $20, $20, $20, $20, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63
    Data.b $6B, $3A, $20, $6E, $75, $6C, $6C, $2C, $0D, $0A, $20, $20, $20, $20, $61, $70, $70, $6C, $79, $52
    Data.b $65, $71, $75, $65, $73, $74, $65, $64, $3A, $20, $66, $61, $6C, $73, $65, $2C, $0D, $0A, $20, $20
    Data.b $20, $20, $61, $70, $70, $6C, $79, $56, $65, $72, $73, $69, $6F, $6E, $3A, $20, $27, $27, $2C, $0D
    Data.b $0A, $20, $20, $20, $20, $77, $61, $69, $74, $69, $6E, $67, $4E, $6F, $74, $69, $66, $69, $65, $64
    Data.b $3A, $20, $27, $27, $2C, $0D, $0A, $20, $20, $20, $20, $64, $69, $72, $74, $79, $47, $75, $61, $72
    Data.b $64, $3A, $20, $66, $61, $6C, $73, $65, $2C, $0D, $0A, $20, $20, $20, $20, $6C, $61, $73, $74, $45
    Data.b $72, $72, $6F, $72, $3A, $20, $7B, $20, $63, $6F, $64, $65, $3A, $20, $27, $4E, $4F, $4E, $45, $27
    Data.b $2C, $20, $6D, $65, $73, $73, $61, $67, $65, $3A, $20, $27, $27, $20, $7D, $0D, $0A, $20, $20, $7D
    Data.b $3B, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $64, $69, $73, $70
    Data.b $61, $74, $63, $68, $28, $6E, $61, $6D, $65, $2C, $20, $64, $65, $74, $61, $69, $6C, $20, $3D, $20
    Data.b $7B, $7D, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $21, $73, $74, $61, $74
    Data.b $65, $2E, $64, $69, $73, $70, $61, $74, $63, $68, $65, $72, $29, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $69, $66, $20, $28, $73, $74, $61, $74, $65, $2E, $71, $75, $65, $75, $65, $2E, $6C
    Data.b $65, $6E, $67, $74, $68, $20, $3C, $20, $51, $55, $45, $55, $45, $5F, $4C, $49, $4D, $49, $54, $29
    Data.b $20, $73, $74, $61, $74, $65, $2E, $71, $75, $65, $75, $65, $2E, $70, $75, $73, $68, $28, $5B, $6E
    Data.b $61, $6D, $65, $2C, $20, $64, $65, $74, $61, $69, $6C, $5D, $29, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20
    Data.b $20, $20, $63, $6F, $6E, $73, $74, $20, $65, $76, $65, $6E, $74, $49, $64, $20, $3D, $20, $73, $74
    Data.b $61, $74, $65, $2E, $65, $76, $65, $6E, $74, $49, $64, $73, $5B, $6E, $61, $6D, $65, $5D, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $69, $66, $20, $28, $21, $65, $76, $65, $6E, $74, $49, $64, $29, $20, $72
    Data.b $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $6C, $65, $74, $20, $64, $61, $74, $61
    Data.b $20, $3D, $20, $4E, $75, $6D, $62, $65, $72, $28, $64, $65, $74, $61, $69, $6C, $2E, $64, $61, $74
    Data.b $61, $29, $20, $7C, $7C, $20, $30, $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $6E, $61
    Data.b $6D, $65, $20, $3D, $3D, $3D, $20, $27, $65, $72, $72, $6F, $72, $27, $29, $20, $64, $61, $74, $61
    Data.b $20, $3D, $20, $73, $74, $61, $74, $65, $2E, $65, $72, $72, $6F, $72, $49, $64, $73, $5B, $64, $65
    Data.b $74, $61, $69, $6C, $2E, $63, $6F, $64, $65, $5D, $20, $7C, $7C, $20, $73, $74, $61, $74, $65, $2E
    Data.b $65, $72, $72, $6F, $72, $49, $64, $73, $2E, $55, $4E, $4B, $4E, $4F, $57, $4E, $20, $7C, $7C, $20
    Data.b $30, $3B, $0D, $0A, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $64, $69, $73, $70, $61, $74
    Data.b $63, $68, $65, $72, $28, $65, $76, $65, $6E, $74, $49, $64, $2C, $20, $64, $61, $74, $61, $2C, $20
    Data.b $53, $74, $72, $69, $6E, $67, $28, $64, $65, $74, $61, $69, $6C, $2E, $6D, $65, $73, $73, $61, $67
    Data.b $65, $20, $7C, $7C, $20, $27, $27, $29, $29, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20
    Data.b $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $63
    Data.b $6F, $64, $65, $2C, $20, $6D, $65, $73, $73, $61, $67, $65, $29, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $73, $74, $61, $74, $65, $2E, $6C, $61, $73, $74, $45, $72, $72, $6F, $72, $20, $3D, $20, $7B
    Data.b $20, $63, $6F, $64, $65, $2C, $20, $6D, $65, $73, $73, $61, $67, $65, $20, $7D, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $64, $69, $73, $70, $61, $74, $63, $68, $28, $27, $65, $72, $72, $6F, $72, $27, $2C
    Data.b $20, $7B, $20, $63, $6F, $64, $65, $2C, $20, $6D, $65, $73, $73, $61, $67, $65, $20, $7D, $29, $3B
    Data.b $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20
    Data.b $63, $6C, $65, $61, $72, $45, $72, $72, $6F, $72, $28, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20
    Data.b $73, $74, $61, $74, $65, $2E, $6C, $61, $73, $74, $45, $72, $72, $6F, $72, $20, $3D, $20, $7B, $20
    Data.b $63, $6F, $64, $65, $3A, $20, $27, $4E, $4F, $4E, $45, $27, $2C, $20, $6D, $65, $73, $73, $61, $67
    Data.b $65, $3A, $20, $27, $27, $20, $7D, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66
    Data.b $75, $6E, $63, $74, $69, $6F, $6E, $20, $66, $61, $69, $6C, $75, $72, $65, $43, $6F, $64, $65, $28
    Data.b $65, $72, $72, $6F, $72, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E
    Data.b $20, $65, $72, $72, $6F, $72, $20, $26, $26, $20, $65, $72, $72, $6F, $72, $2E, $6E, $61, $6D, $65
    Data.b $20, $3D, $3D, $3D, $20, $27, $4E, $6F, $74, $41, $6C, $6C, $6F, $77, $65, $64, $45, $72, $72, $6F
    Data.b $72, $27, $20, $3F, $20, $27, $55, $53, $45, $52, $5F, $41, $43, $54, $49, $56, $41, $54, $49, $4F
    Data.b $4E, $5F, $52, $45, $51, $55, $49, $52, $45, $44, $27, $20, $3A, $20, $27, $53, $45, $52, $56, $49
    Data.b $43, $45, $5F, $57, $4F, $52, $4B, $45, $52, $27, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A
    Data.b $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $68, $61, $73, $50, $77, $61, $53, $75, $70
    Data.b $70, $6F, $72, $74, $28, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $21, $77
    Data.b $69, $6E, $64, $6F, $77, $2E, $69, $73, $53, $65, $63, $75, $72, $65, $43, $6F, $6E, $74, $65, $78
    Data.b $74, $29, $20, $72, $65, $74, $75, $72, $6E, $20, $27, $49, $4E, $53, $45, $43, $55, $52, $45, $5F
    Data.b $43, $4F, $4E, $54, $45, $58, $54, $27, $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $21
    Data.b $28, $27, $73, $65, $72, $76, $69, $63, $65, $57, $6F, $72, $6B, $65, $72, $27, $20, $69, $6E, $20
    Data.b $6E, $61, $76, $69, $67, $61, $74, $6F, $72, $29, $20, $7C, $7C, $20, $21, $28, $27, $63, $61, $63
    Data.b $68, $65, $73, $27, $20, $69, $6E, $20, $77, $69, $6E, $64, $6F, $77, $29, $20, $7C, $7C, $20, $74
    Data.b $79, $70, $65, $6F, $66, $20, $4D, $65, $73, $73, $61, $67, $65, $43, $68, $61, $6E, $6E, $65, $6C
    Data.b $20, $21, $3D, $3D, $20, $27, $66, $75, $6E, $63, $74, $69, $6F, $6E, $27, $29, $20, $7B, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $27, $4E, $4F, $54, $5F, $53, $55
    Data.b $50, $50, $4F, $52, $54, $45, $44, $27, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20
    Data.b $20, $20, $72, $65, $74, $75, $72, $6E, $20, $27, $27, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D
    Data.b $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $77, $69, $74, $68, $54, $69, $6D, $65
    Data.b $6F, $75, $74, $28, $70, $72, $6F, $6D, $69, $73, $65, $2C, $20, $6D, $69, $6C, $6C, $69, $73, $65
    Data.b $63, $6F, $6E, $64, $73, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $6C, $65, $74, $20, $74, $69
    Data.b $6D, $65, $72, $20, $3D, $20, $30, $3B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E
    Data.b $20, $6E, $65, $77, $20, $50, $72, $6F, $6D, $69, $73, $65, $28, $28, $72, $65, $73, $6F, $6C, $76
    Data.b $65, $2C, $20, $72, $65, $6A, $65, $63, $74, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $74, $69, $6D, $65, $72, $20, $3D, $20, $77, $69, $6E, $64, $6F, $77, $2E, $73, $65
    Data.b $74, $54, $69, $6D, $65, $6F, $75, $74, $28, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $65, $72, $72, $6F, $72, $20
    Data.b $3D, $20, $6E, $65, $77, $20, $45, $72, $72, $6F, $72, $28, $27, $74, $69, $6D, $65, $6F, $75, $74
    Data.b $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $65, $72, $72, $6F, $72
    Data.b $2E, $6E, $61, $6D, $65, $20, $3D, $20, $27, $54, $69, $6D, $65, $6F, $75, $74, $45, $72, $72, $6F
    Data.b $72, $27, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $6A, $65, $63
    Data.b $74, $28, $65, $72, $72, $6F, $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $2C, $20
    Data.b $6D, $69, $6C, $6C, $69, $73, $65, $63, $6F, $6E, $64, $73, $29, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $70, $72, $6F, $6D, $69, $73, $65, $2E, $74, $68, $65, $6E, $28, $72, $65, $73, $6F, $6C
    Data.b $76, $65, $2C, $20, $72, $65, $6A, $65, $63, $74, $29, $2E, $66, $69, $6E, $61, $6C, $6C, $79, $28
    Data.b $28, $29, $20, $3D, $3E, $20, $77, $69, $6E, $64, $6F, $77, $2E, $63, $6C, $65, $61, $72, $54, $69
    Data.b $6D, $65, $6F, $75, $74, $28, $74, $69, $6D, $65, $72, $29, $29, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $7D, $29, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69
    Data.b $6F, $6E, $20, $72, $65, $70, $6F, $72, $74, $65, $64, $28, $65, $72, $72, $6F, $72, $29, $20, $7B
    Data.b $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $65, $72, $72, $6F, $72, $20, $26, $26, $20, $74
    Data.b $79, $70, $65, $6F, $66, $20, $65, $72, $72, $6F, $72, $20, $3D, $3D, $3D, $20, $27, $6F, $62, $6A
    Data.b $65, $63, $74, $27, $29, $20, $65, $72, $72, $6F, $72, $2E, $72, $65, $70, $6F, $72, $74, $65, $64
    Data.b $20, $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E
    Data.b $20, $65, $72, $72, $6F, $72, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $2F, $2F
    Data.b $20, $41, $6C, $6C, $20, $76, $65, $72, $73, $69, $6F, $6E, $73, $20, $73, $68, $61, $72, $65, $20
    Data.b $6F, $6E, $65, $20, $73, $63, $72, $69, $70, $74, $20, $55, $52, $4C, $2C, $20, $73, $6F, $20, $64
    Data.b $75, $70, $6C, $69, $63, $61, $74, $65, $73, $20, $61, $72, $65, $20, $64, $65, $74, $65, $63, $74
    Data.b $65, $64, $20, $70, $65, $72, $20, $77, $6F, $72, $6B, $65, $72, $20, $6F, $62, $6A, $65, $63, $74
    Data.b $2E, $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $6E, $6F, $74, $69, $66, $79
    Data.b $55, $70, $64, $61, $74, $65, $41, $76, $61, $69, $6C, $61, $62, $6C, $65, $28, $66, $6F, $72, $63
    Data.b $65, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $77, $61, $69, $74
    Data.b $69, $6E, $67, $20, $3D, $20, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61
    Data.b $74, $69, $6F, $6E, $20, $26, $26, $20, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74
    Data.b $72, $61, $74, $69, $6F, $6E, $2E, $77, $61, $69, $74, $69, $6E, $67, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $69, $66, $20, $28, $21, $77, $61, $69, $74, $69, $6E, $67, $20, $7C, $7C, $20, $28, $21, $66
    Data.b $6F, $72, $63, $65, $20, $26, $26, $20, $73, $74, $61, $74, $65, $2E, $77, $61, $69, $74, $69, $6E
    Data.b $67, $4E, $6F, $74, $69, $66, $69, $65, $64, $20, $3D, $3D, $3D, $20, $77, $61, $69, $74, $69, $6E
    Data.b $67, $29, $29, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $73, $74, $61
    Data.b $74, $65, $2E, $77, $61, $69, $74, $69, $6E, $67, $4E, $6F, $74, $69, $66, $69, $65, $64, $20, $3D
    Data.b $20, $77, $61, $69, $74, $69, $6E, $67, $3B, $0D, $0A, $20, $20, $20, $20, $64, $69, $73, $70, $61
    Data.b $74, $63, $68, $28, $27, $75, $70, $64, $61, $74, $65, $41, $76, $61, $69, $6C, $61, $62, $6C, $65
    Data.b $27, $2C, $20, $7B, $7D, $29, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75
    Data.b $6E, $63, $74, $69, $6F, $6E, $20, $65, $6E, $73, $75, $72, $65, $52, $65, $67, $69, $73, $74, $72
    Data.b $61, $74, $69, $6F, $6E, $28, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $73
    Data.b $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $50, $72, $6F
    Data.b $6D, $69, $73, $65, $29, $20, $72, $65, $74, $75, $72, $6E, $20, $73, $74, $61, $74, $65, $2E, $72
    Data.b $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $50, $72, $6F, $6D, $69, $73, $65, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $75, $6E, $73, $75, $70, $70, $6F, $72, $74
    Data.b $65, $64, $20, $3D, $20, $68, $61, $73, $50, $77, $61, $53, $75, $70, $70, $6F, $72, $74, $28, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $75, $6E, $73, $75, $70, $70, $6F, $72, $74
    Data.b $65, $64, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F
    Data.b $72, $28, $75, $6E, $73, $75, $70, $70, $6F, $72, $74, $65, $64, $2C, $20, $75, $6E, $73, $75, $70
    Data.b $70, $6F, $72, $74, $65, $64, $20, $3D, $3D, $3D, $20, $27, $49, $4E, $53, $45, $43, $55, $52, $45
    Data.b $5F, $43, $4F, $4E, $54, $45, $58, $54, $27, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $3F
    Data.b $20, $27, $50, $57, $41, $2D, $46, $75, $6E, $6B, $74, $69, $6F, $6E, $65, $6E, $20, $62, $65, $6E
    Data.b $C3, $B6, $74, $69, $67, $65, $6E, $20, $65, $69, $6E, $65, $6E, $20, $73, $69, $63, $68, $65, $72
    Data.b $65, $6E, $20, $42, $72, $6F, $77, $73, $65, $72, $2D, $4B, $6F, $6E, $74, $65, $78, $74, $2E, $27
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $3A, $20, $27, $53, $65, $72, $76, $69, $63, $65
    Data.b $20, $57, $6F, $72, $6B, $65, $72, $20, $6F, $64, $65, $72, $20, $43, $61, $63, $68, $65, $20, $53
    Data.b $74, $6F, $72, $61, $67, $65, $20, $77, $65, $72, $64, $65, $6E, $20, $6E, $69, $63, $68, $74, $20
    Data.b $75, $6E, $74, $65, $72, $73, $74, $C3, $BC, $74, $7A, $74, $2E, $27, $29, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $50, $72, $6F, $6D, $69, $73, $65, $2E, $72
    Data.b $65, $6A, $65, $63, $74, $28, $72, $65, $70, $6F, $72, $74, $65, $64, $28, $6E, $65, $77, $20, $45
    Data.b $72, $72, $6F, $72, $28, $75, $6E, $73, $75, $70, $70, $6F, $72, $74, $65, $64, $29, $29, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74
    Data.b $20, $77, $6F, $72, $6B, $65, $72, $55, $72, $6C, $20, $3D, $20, $6E, $65, $77, $20, $55, $52, $4C
    Data.b $28, $27, $2E, $2F, $73, $77, $2E, $6A, $73, $27, $2C, $20, $6C, $6F, $63, $61, $74, $69, $6F, $6E
    Data.b $2E, $68, $72, $65, $66, $29, $3B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $73
    Data.b $63, $6F, $70, $65, $55, $72, $6C, $20, $3D, $20, $6E, $65, $77, $20, $55, $52, $4C, $28, $27, $2E
    Data.b $2F, $27, $2C, $20, $6C, $6F, $63, $61, $74, $69, $6F, $6E, $2E, $68, $72, $65, $66, $29, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74
    Data.b $69, $6F, $6E, $50, $72, $6F, $6D, $69, $73, $65, $20, $3D, $20, $6E, $61, $76, $69, $67, $61, $74
    Data.b $6F, $72, $2E, $73, $65, $72, $76, $69, $63, $65, $57, $6F, $72, $6B, $65, $72, $2E, $67, $65, $74
    Data.b $52, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $28, $73, $63, $6F, $70, $65, $55, $72
    Data.b $6C, $2E, $68, $72, $65, $66, $29, $0D, $0A, $20, $20, $20, $20, $20, $20, $2E, $74, $68, $65, $6E
    Data.b $28, $65, $78, $69, $73, $74, $69, $6E, $67, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $69, $66, $20, $28, $65, $78, $69, $73, $74, $69, $6E, $67, $29, $20, $7B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $73, $63, $72
    Data.b $69, $70, $74, $73, $20, $3D, $20, $5B, $65, $78, $69, $73, $74, $69, $6E, $67, $2E, $61, $63, $74
    Data.b $69, $76, $65, $2C, $20, $65, $78, $69, $73, $74, $69, $6E, $67, $2E, $77, $61, $69, $74, $69, $6E
    Data.b $67, $2C, $20, $65, $78, $69, $73, $74, $69, $6E, $67, $2E, $69, $6E, $73, $74, $61, $6C, $6C, $69
    Data.b $6E, $67, $5D, $2E, $66, $69, $6C, $74, $65, $72, $28, $42, $6F, $6F, $6C, $65, $61, $6E, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $73, $63, $72, $69
    Data.b $70, $74, $73, $2E, $6C, $65, $6E, $67, $74, $68, $20, $26, $26, $20, $73, $63, $72, $69, $70, $74
    Data.b $73, $2E, $65, $76, $65, $72, $79, $28, $77, $6F, $72, $6B, $65, $72, $20, $3D, $3E, $20, $6E, $65
    Data.b $77, $20, $55, $52, $4C, $28, $77, $6F, $72, $6B, $65, $72, $2E, $73, $63, $72, $69, $70, $74, $55
    Data.b $52, $4C, $29, $2E, $68, $72, $65, $66, $20, $21, $3D, $3D, $20, $77, $6F, $72, $6B, $65, $72, $55
    Data.b $72, $6C, $2E, $68, $72, $65, $66, $29, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $74, $68, $72, $6F, $77, $20, $6E, $65, $77, $20, $45, $72, $72, $6F, $72
    Data.b $28, $27, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2D, $63, $6F, $6E, $66, $6C
    Data.b $69, $63, $74, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $65, $78
    Data.b $69, $73, $74, $69, $6E, $67, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $6E, $61, $76, $69, $67
    Data.b $61, $74, $6F, $72, $2E, $73, $65, $72, $76, $69, $63, $65, $57, $6F, $72, $6B, $65, $72, $2E, $72
    Data.b $65, $67, $69, $73, $74, $65, $72, $28, $77, $6F, $72, $6B, $65, $72, $55, $72, $6C, $2E, $68, $72
    Data.b $65, $66, $2C, $20, $7B, $20, $73, $63, $6F, $70, $65, $3A, $20, $73, $63, $6F, $70, $65, $55, $72
    Data.b $6C, $2E, $70, $61, $74, $68, $6E, $61, $6D, $65, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $7D, $29, $0D, $0A, $20, $20, $20, $20, $20, $20, $2E, $74, $68, $65, $6E, $28, $72, $65
    Data.b $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74
    Data.b $69, $6F, $6E, $20, $3D, $20, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $20, $20, $61, $74, $74, $61, $63, $68, $52, $65, $67, $69, $73
    Data.b $74, $72, $61, $74, $69, $6F, $6E, $28, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E
    Data.b $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $72
    Data.b $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $7D, $29, $0D, $0A, $20, $20, $20, $20, $20, $20, $2E, $63, $61, $74, $63, $68, $28, $65, $72, $72
    Data.b $6F, $72, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $73, $74, $61
    Data.b $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $50, $72, $6F, $6D, $69
    Data.b $73, $65, $20, $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $63, $6F, $6E, $73, $74, $20, $63, $6F, $64, $65, $20, $3D, $20, $65, $72, $72, $6F, $72, $2E, $6E
    Data.b $61, $6D, $65, $20, $3D, $3D, $3D, $20, $27, $54, $69, $6D, $65, $6F, $75, $74, $45, $72, $72, $6F
    Data.b $72, $27, $20, $3F, $20, $27, $54, $49, $4D, $45, $4F, $55, $54, $27, $20, $3A, $20, $27, $53, $45
    Data.b $52, $56, $49, $43, $45, $5F, $57, $4F, $52, $4B, $45, $52, $27, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $63, $6F, $64, $65, $2C, $20, $65
    Data.b $72, $72, $6F, $72, $2E, $6D, $65, $73, $73, $61, $67, $65, $20, $3D, $3D, $3D, $20, $27, $72, $65
    Data.b $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2D, $63, $6F, $6E, $66, $6C, $69, $63, $74, $27
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $3F, $20, $27, $45, $69, $6E, $20, $61
    Data.b $6E, $64, $65, $72, $65, $72, $20, $53, $65, $72, $76, $69, $63, $65, $20, $57, $6F, $72, $6B, $65
    Data.b $72, $20, $76, $65, $72, $77, $65, $6E, $64, $65, $74, $20, $62, $65, $72, $65, $69, $74, $73, $20
    Data.b $64, $69, $65, $73, $65, $6E, $20, $41, $70, $70, $2D, $53, $63, $6F, $70, $65, $2E, $27, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $3A, $20, $27, $44, $65, $72, $20, $50, $57, $41
    Data.b $2D, $53, $65, $72, $76, $69, $63, $65, $2D, $57, $6F, $72, $6B, $65, $72, $20, $6B, $6F, $6E, $6E
    Data.b $74, $65, $20, $6E, $69, $63, $68, $74, $20, $72, $65, $67, $69, $73, $74, $72, $69, $65, $72, $74
    Data.b $20, $77, $65, $72, $64, $65, $6E, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $74, $68, $72, $6F, $77, $20, $72, $65, $70, $6F, $72, $74, $65, $64, $28, $65, $72, $72, $6F
    Data.b $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $72, $65, $74, $75, $72, $6E, $20, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72
    Data.b $61, $74, $69, $6F, $6E, $50, $72, $6F, $6D, $69, $73, $65, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A
    Data.b $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $61, $74, $74, $61, $63, $68, $52
    Data.b $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $28, $72, $65, $67, $69, $73, $74, $72, $61
    Data.b $74, $69, $6F, $6E, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $61, $74, $74
    Data.b $61, $63, $68, $65, $64, $52, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $73, $2E, $68
    Data.b $61, $73, $28, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $29, $29, $20, $72, $65
    Data.b $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $61, $74, $74, $61, $63, $68, $65, $64, $52
    Data.b $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $73, $2E, $61, $64, $64, $28, $72, $65, $67
    Data.b $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $29, $3B, $0D, $0A, $20, $20, $20, $20, $72, $65, $67
    Data.b $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2E, $61, $64, $64, $45, $76, $65, $6E, $74, $4C, $69
    Data.b $73, $74, $65, $6E, $65, $72, $28, $27, $75, $70, $64, $61, $74, $65, $66, $6F, $75, $6E, $64, $27
    Data.b $2C, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E
    Data.b $73, $74, $20, $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E, $67, $20, $3D, $20, $72, $65, $67, $69
    Data.b $73, $74, $72, $61, $74, $69, $6F, $6E, $2E, $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E, $67, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $21, $69, $6E, $73, $74, $61, $6C, $6C
    Data.b $69, $6E, $67, $29, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E, $67, $2E, $61, $64, $64, $45, $76, $65, $6E, $74, $4C
    Data.b $69, $73, $74, $65, $6E, $65, $72, $28, $27, $73, $74, $61, $74, $65, $63, $68, $61, $6E, $67, $65
    Data.b $27, $2C, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $69, $66, $20, $28, $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E, $67, $2E, $73, $74, $61, $74, $65
    Data.b $20, $3D, $3D, $3D, $20, $27, $69, $6E, $73, $74, $61, $6C, $6C, $65, $64, $27, $20, $26, $26, $20
    Data.b $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2E, $77, $61, $69, $74, $69, $6E, $67
    Data.b $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $6E, $6F, $74, $69, $66
    Data.b $79, $55, $70, $64, $61, $74, $65, $41, $76, $61, $69, $6C, $61, $62, $6C, $65, $28, $29, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $20, $65, $6C, $73, $65, $20, $69, $66, $20, $28
    Data.b $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E, $67, $2E, $73, $74, $61, $74, $65, $20, $3D, $3D, $3D
    Data.b $20, $27, $72, $65, $64, $75, $6E, $64, $61, $6E, $74, $27, $20, $26, $26, $20, $73, $74, $61, $74
    Data.b $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63, $6B, $29, $20, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $53, $45
    Data.b $52, $56, $49, $43, $45, $5F, $57, $4F, $52, $4B, $45, $52, $27, $2C, $20, $27, $44, $69, $65, $20
    Data.b $53, $65, $72, $76, $69, $63, $65, $2D, $57, $6F, $72, $6B, $65, $72, $2D, $41, $6B, $74, $75, $61
    Data.b $6C, $69, $73, $69, $65, $72, $75, $6E, $67, $20, $69, $73, $74, $20, $66, $65, $68, $6C, $67, $65
    Data.b $73, $63, $68, $6C, $61, $67, $65, $6E, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63
    Data.b $6B, $20, $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69
    Data.b $6F, $6E, $2E, $77, $61, $69, $74, $69, $6E, $67, $29, $20, $6E, $6F, $74, $69, $66, $79, $55, $70
    Data.b $64, $61, $74, $65, $41, $76, $61, $69, $6C, $61, $62, $6C, $65, $28, $29, $3B, $0D, $0A, $20, $20
    Data.b $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $73, $65, $6E, $64
    Data.b $57, $6F, $72, $6B, $65, $72, $4D, $65, $73, $73, $61, $67, $65, $28, $77, $6F, $72, $6B, $65, $72
    Data.b $2C, $20, $6D, $65, $73, $73, $61, $67, $65, $2C, $20, $74, $69, $6D, $65, $6F, $75, $74, $29, $20
    Data.b $7B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $6E, $65, $77, $20, $50, $72
    Data.b $6F, $6D, $69, $73, $65, $28, $28, $72, $65, $73, $6F, $6C, $76, $65, $2C, $20, $72, $65, $6A, $65
    Data.b $63, $74, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73
    Data.b $74, $20, $63, $68, $61, $6E, $6E, $65, $6C, $20, $3D, $20, $6E, $65, $77, $20, $4D, $65, $73, $73
    Data.b $61, $67, $65, $43, $68, $61, $6E, $6E, $65, $6C, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $63, $6F, $6E, $73, $74, $20, $74, $69, $6D, $65, $72, $20, $3D, $20, $77, $69, $6E, $64, $6F
    Data.b $77, $2E, $73, $65, $74, $54, $69, $6D, $65, $6F, $75, $74, $28, $28, $29, $20, $3D, $3E, $20, $7B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $68, $61, $6E, $6E, $65, $6C, $2E, $70, $6F
    Data.b $72, $74, $31, $2E, $63, $6C, $6F, $73, $65, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $72, $65, $6A, $65, $63, $74, $28, $4F, $62, $6A, $65, $63, $74, $2E, $61, $73, $73, $69
    Data.b $67, $6E, $28, $6E, $65, $77, $20, $45, $72, $72, $6F, $72, $28, $27, $74, $69, $6D, $65, $6F, $75
    Data.b $74, $27, $29, $2C, $20, $7B, $20, $6E, $61, $6D, $65, $3A, $20, $27, $54, $69, $6D, $65, $6F, $75
    Data.b $74, $45, $72, $72, $6F, $72, $27, $20, $7D, $29, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $7D, $2C, $20, $74, $69, $6D, $65, $6F, $75, $74, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $63, $68, $61, $6E, $6E, $65, $6C, $2E, $70, $6F, $72, $74, $31, $2E, $6F, $6E, $6D, $65, $73, $73
    Data.b $61, $67, $65, $20, $3D, $20, $65, $76, $65, $6E, $74, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $77, $69, $6E, $64, $6F, $77, $2E, $63, $6C, $65, $61, $72, $54, $69
    Data.b $6D, $65, $6F, $75, $74, $28, $74, $69, $6D, $65, $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $63, $68, $61, $6E, $6E, $65, $6C, $2E, $70, $6F, $72, $74, $31, $2E, $63, $6C, $6F
    Data.b $73, $65, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $73, $6F, $6C
    Data.b $76, $65, $28, $65, $76, $65, $6E, $74, $2E, $64, $61, $74, $61, $20, $7C, $7C, $20, $7B, $7D, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $74
    Data.b $72, $79, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $77, $6F, $72, $6B, $65, $72
    Data.b $2E, $70, $6F, $73, $74, $4D, $65, $73, $73, $61, $67, $65, $28, $6D, $65, $73, $73, $61, $67, $65
    Data.b $2C, $20, $5B, $63, $68, $61, $6E, $6E, $65, $6C, $2E, $70, $6F, $72, $74, $32, $5D, $29, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $7D, $20, $63, $61, $74, $63, $68, $20, $28, $65, $72, $72, $6F
    Data.b $72, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $77, $69, $6E, $64, $6F, $77
    Data.b $2E, $63, $6C, $65, $61, $72, $54, $69, $6D, $65, $6F, $75, $74, $28, $74, $69, $6D, $65, $72, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $68, $61, $6E, $6E, $65, $6C, $2E, $70
    Data.b $6F, $72, $74, $31, $2E, $63, $6C, $6F, $73, $65, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $72, $65, $6A, $65, $63, $74, $28, $65, $72, $72, $6F, $72, $29, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $7D
    Data.b $0D, $0A, $0D, $0A, $20, $20, $61, $73, $79, $6E, $63, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E
    Data.b $20, $72, $65, $66, $72, $65, $73, $68, $4F, $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74, $75
    Data.b $73, $28, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $72, $65, $67
    Data.b $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $20, $3D, $20, $73, $74, $61, $74, $65, $2E, $72, $65
    Data.b $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E
    Data.b $73, $74, $20, $77, $6F, $72, $6B, $65, $72, $20, $3D, $20, $72, $65, $67, $69, $73, $74, $72, $61
    Data.b $74, $69, $6F, $6E, $20, $26, $26, $20, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E
    Data.b $2E, $61, $63, $74, $69, $76, $65, $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $21, $77
    Data.b $6F, $72, $6B, $65, $72, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73
    Data.b $74, $20, $63, $68, $61, $6E, $67, $65, $64, $20, $3D, $20, $21, $73, $74, $61, $74, $65, $2E, $6F
    Data.b $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74, $75, $73, $4B, $6E, $6F, $77, $6E, $20, $7C, $7C
    Data.b $20, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $52, $65, $61, $64, $79, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E
    Data.b $65, $52, $65, $61, $64, $79, $20, $3D, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74
    Data.b $75, $73, $4B, $6E, $6F, $77, $6E, $20, $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $69, $66, $20, $28, $63, $68, $61, $6E, $67, $65, $64, $29, $20, $64, $69, $73, $70
    Data.b $61, $74, $63, $68, $28, $27, $6F, $66, $66, $6C, $69, $6E, $65, $55, $6E, $61, $76, $61, $69, $6C
    Data.b $61, $62, $6C, $65, $27, $2C, $20, $7B, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $72
    Data.b $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $0D
    Data.b $0A, $20, $20, $20, $20, $74, $72, $79, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F
    Data.b $6E, $73, $74, $20, $73, $74, $61, $74, $75, $73, $20, $3D, $20, $61, $77, $61, $69, $74, $20, $73
    Data.b $65, $6E, $64, $57, $6F, $72, $6B, $65, $72, $4D, $65, $73, $73, $61, $67, $65, $28, $77, $6F, $72
    Data.b $6B, $65, $72, $2C, $20, $7B, $20, $74, $79, $70, $65, $3A, $20, $27, $53, $42, $5F, $50, $57, $41
    Data.b $5F, $53, $54, $41, $54, $55, $53, $27, $20, $7D, $2C, $20, $53, $54, $41, $54, $55, $53, $5F, $54
    Data.b $49, $4D, $45, $4F, $55, $54, $5F, $4D, $53, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $69
    Data.b $66, $20, $28, $73, $74, $61, $74, $75, $73, $2E, $74, $79, $70, $65, $20, $21, $3D, $3D, $20, $27
    Data.b $53, $42, $5F, $50, $57, $41, $5F, $53, $54, $41, $54, $55, $53, $5F, $52, $45, $53, $55, $4C, $54
    Data.b $27, $29, $20, $74, $68, $72, $6F, $77, $20, $6E, $65, $77, $20, $45, $72, $72, $6F, $72, $28, $27
    Data.b $69, $6E, $76, $61, $6C, $69, $64, $2D, $73, $74, $61, $74, $75, $73, $27, $29, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $69, $66, $20, $28, $73, $74, $61, $74, $75, $73, $2E, $65, $72, $72, $6F
    Data.b $72, $20, $3D, $3D, $3D, $20, $27, $43, $41, $43, $48, $45, $5F, $53, $54, $4F, $52, $41, $47, $45
    Data.b $27, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $74, $68, $72, $6F, $77, $20
    Data.b $4F, $62, $6A, $65, $63, $74, $2E, $61, $73, $73, $69, $67, $6E, $28, $6E, $65, $77, $20, $45, $72
    Data.b $72, $6F, $72, $28, $27, $63, $61, $63, $68, $65, $2D, $73, $74, $6F, $72, $61, $67, $65, $27, $29
    Data.b $2C, $20, $7B, $20, $6E, $61, $6D, $65, $3A, $20, $27, $43, $61, $63, $68, $65, $53, $74, $6F, $72
    Data.b $61, $67, $65, $45, $72, $72, $6F, $72, $27, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $7D, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $63, $68, $61, $6E
    Data.b $67, $65, $64, $20, $3D, $20, $21, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65
    Data.b $53, $74, $61, $74, $75, $73, $4B, $6E, $6F, $77, $6E, $20, $7C, $7C, $20, $73, $74, $61, $74, $65
    Data.b $2E, $6F, $66, $66, $6C, $69, $6E, $65, $52, $65, $61, $64, $79, $20, $21, $3D, $3D, $20, $28, $73
    Data.b $74, $61, $74, $75, $73, $2E, $72, $65, $61, $64, $79, $20, $3D, $3D, $3D, $20, $74, $72, $75, $65
    Data.b $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C
    Data.b $69, $6E, $65, $52, $65, $61, $64, $79, $20, $3D, $20, $73, $74, $61, $74, $75, $73, $2E, $72, $65
    Data.b $61, $64, $79, $20, $3D, $3D, $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74, $75, $73
    Data.b $4B, $6E, $6F, $77, $6E, $20, $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $73, $74, $61, $74, $65, $2E, $63, $61, $63, $68, $65, $56, $65, $72, $73, $69, $6F, $6E, $20
    Data.b $3D, $20, $74, $79, $70, $65, $6F, $66, $20, $73, $74, $61, $74, $75, $73, $2E, $63, $61, $63, $68
    Data.b $65, $56, $65, $72, $73, $69, $6F, $6E, $20, $3D, $3D, $3D, $20, $27, $73, $74, $72, $69, $6E, $67
    Data.b $27, $20, $3F, $20, $73, $74, $61, $74, $75, $73, $2E, $63, $61, $63, $68, $65, $56, $65, $72, $73
    Data.b $69, $6F, $6E, $20, $3A, $20, $27, $27, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6C, $65
    Data.b $61, $72, $45, $72, $72, $6F, $72, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $69, $66
    Data.b $20, $28, $63, $68, $61, $6E, $67, $65, $64, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $69, $66, $20, $28, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $52
    Data.b $65, $61, $64, $79, $29, $20, $64, $69, $73, $70, $61, $74, $63, $68, $28, $27, $6F, $66, $66, $6C
    Data.b $69, $6E, $65, $52, $65, $61, $64, $79, $27, $2C, $20, $7B, $20, $6D, $65, $73, $73, $61, $67, $65
    Data.b $3A, $20, $73, $74, $61, $74, $65, $2E, $63, $61, $63, $68, $65, $56, $65, $72, $73, $69, $6F, $6E
    Data.b $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $65, $6C, $73, $65, $20, $64
    Data.b $69, $73, $70, $61, $74, $63, $68, $28, $27, $6F, $66, $66, $6C, $69, $6E, $65, $55, $6E, $61, $76
    Data.b $61, $69, $6C, $61, $62, $6C, $65, $27, $2C, $20, $7B, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $73, $74
    Data.b $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $52, $65, $61, $64, $79, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $7D, $20, $63, $61, $74, $63, $68, $20, $28, $65, $72, $72, $6F, $72, $29, $20, $7B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $63, $68, $61, $6E, $67, $65
    Data.b $64, $20, $3D, $20, $21, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $53, $74
    Data.b $61, $74, $75, $73, $4B, $6E, $6F, $77, $6E, $20, $7C, $7C, $20, $73, $74, $61, $74, $65, $2E, $6F
    Data.b $66, $66, $6C, $69, $6E, $65, $52, $65, $61, $64, $79, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $52, $65, $61, $64, $79, $20, $3D
    Data.b $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65
    Data.b $2E, $6F, $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74, $75, $73, $4B, $6E, $6F, $77, $6E, $20
    Data.b $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74
    Data.b $20, $63, $6F, $64, $65, $20, $3D, $20, $65, $72, $72, $6F, $72, $2E, $6E, $61, $6D, $65, $20, $3D
    Data.b $3D, $3D, $20, $27, $54, $69, $6D, $65, $6F, $75, $74, $45, $72, $72, $6F, $72, $27, $20, $3F, $20
    Data.b $27, $54, $49, $4D, $45, $4F, $55, $54, $27, $20, $3A, $20, $27, $53, $45, $52, $56, $49, $43, $45
    Data.b $5F, $57, $4F, $52, $4B, $45, $52, $27, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $65, $74
    Data.b $45, $72, $72, $6F, $72, $28, $63, $6F, $64, $65, $2C, $20, $65, $72, $72, $6F, $72, $2E, $6E, $61
    Data.b $6D, $65, $20, $3D, $3D, $3D, $20, $27, $54, $69, $6D, $65, $6F, $75, $74, $45, $72, $72, $6F, $72
    Data.b $27, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $3F, $20, $27, $5A, $65, $69, $74, $C3, $BC
    Data.b $62, $65, $72, $73, $63, $68, $72, $65, $69, $74, $75, $6E, $67, $20, $62, $65, $69, $20, $64, $65
    Data.b $72, $20, $50, $72, $C3, $BC, $66, $75, $6E, $67, $20, $64, $65, $72, $20, $4F, $66, $66, $6C, $69
    Data.b $6E, $65, $2D, $52, $65, $73, $73, $6F, $75, $72, $63, $65, $6E, $2E, $27, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $3A, $20, $65, $72, $72, $6F, $72, $2E, $6E, $61, $6D, $65, $20, $3D, $3D
    Data.b $3D, $20, $27, $43, $61, $63, $68, $65, $53, $74, $6F, $72, $61, $67, $65, $45, $72, $72, $6F, $72
    Data.b $27, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $3F, $20, $27, $44, $65, $72, $20
    Data.b $42, $72, $6F, $77, $73, $65, $72, $7A, $75, $67, $72, $69, $66, $66, $20, $61, $75, $66, $20, $43
    Data.b $61, $63, $68, $65, $20, $53, $74, $6F, $72, $61, $67, $65, $20, $69, $73, $74, $20, $66, $65, $68
    Data.b $6C, $67, $65, $73, $63, $68, $6C, $61, $67, $65, $6E, $3B, $20, $4F, $66, $66, $6C, $69, $6E, $65
    Data.b $2D, $42, $65, $72, $65, $69, $74, $73, $63, $68, $61, $66, $74, $20, $69, $73, $74, $20, $6E, $69
    Data.b $63, $68, $74, $20, $62, $65, $73, $74, $C3, $A4, $74, $69, $67, $74, $2E, $27, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $3A, $20, $27, $44, $65, $72, $20, $53, $65, $72, $76, $69, $63, $65
    Data.b $20, $57, $6F, $72, $6B, $65, $72, $20, $6B, $6F, $6E, $6E, $74, $65, $20, $64, $65, $6E, $20, $4F
    Data.b $66, $66, $6C, $69, $6E, $65, $2D, $53, $74, $61, $74, $75, $73, $20, $6E, $69, $63, $68, $74, $20
    Data.b $62, $65, $73, $74, $C3, $A4, $74, $69, $67, $65, $6E, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $69, $66, $20, $28, $63, $68, $61, $6E, $67, $65, $64, $29, $20, $64, $69, $73, $70
    Data.b $61, $74, $63, $68, $28, $27, $6F, $66, $66, $6C, $69, $6E, $65, $55, $6E, $61, $76, $61, $69, $6C
    Data.b $61, $62, $6C, $65, $27, $2C, $20, $7B, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $72
    Data.b $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $0D
    Data.b $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $61, $73, $79, $6E, $63, $20, $66, $75, $6E, $63
    Data.b $74, $69, $6F, $6E, $20, $69, $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $28, $29, $20, $7B, $0D
    Data.b $0A, $20, $20, $20, $20, $69, $66, $20, $28, $73, $74, $61, $74, $65, $2E, $69, $6E, $69, $74, $69
    Data.b $61, $6C, $69, $7A, $65, $64, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $66
    Data.b $72, $65, $73, $68, $4F, $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74, $75, $73, $28, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $74, $72, $75, $65, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $73, $74, $61
    Data.b $74, $65, $2E, $69, $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $50, $72, $6F, $6D, $69, $73, $65
    Data.b $29, $20, $72, $65, $74, $75, $72, $6E, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $73, $74, $61, $74, $65, $2E, $69, $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $50, $72, $6F, $6D
    Data.b $69, $73, $65, $20, $3D, $20, $28, $61, $73, $79, $6E, $63, $20, $28, $29, $20, $3D, $3E, $20, $7B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $72, $65, $67, $69, $73, $74
    Data.b $72, $61, $74, $69, $6F, $6E, $20, $3D, $20, $61, $77, $61, $69, $74, $20, $77, $69, $74, $68, $54
    Data.b $69, $6D, $65, $6F, $75, $74, $28, $65, $6E, $73, $75, $72, $65, $52, $65, $67, $69, $73, $74, $72
    Data.b $61, $74, $69, $6F, $6E, $28, $29, $2C, $20, $52, $45, $41, $44, $59, $5F, $54, $49, $4D, $45, $4F
    Data.b $55, $54, $5F, $4D, $53, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65
    Data.b $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $20, $3D, $20, $61, $77, $61, $69
    Data.b $74, $20, $77, $69, $74, $68, $54, $69, $6D, $65, $6F, $75, $74, $28, $6E, $61, $76, $69, $67, $61
    Data.b $74, $6F, $72, $2E, $73, $65, $72, $76, $69, $63, $65, $57, $6F, $72, $6B, $65, $72, $2E, $72, $65
    Data.b $61, $64, $79, $2C, $20, $52, $45, $41, $44, $59, $5F, $54, $49, $4D, $45, $4F, $55, $54, $5F, $4D
    Data.b $53, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $61, $74, $74, $61, $63, $68, $52, $65, $67
    Data.b $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $28, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69
    Data.b $73, $74, $72, $61, $74, $69, $6F, $6E, $20, $7C, $7C, $20, $72, $65, $67, $69, $73, $74, $72, $61
    Data.b $74, $69, $6F, $6E, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $61, $77, $61, $69, $74, $20
    Data.b $72, $65, $66, $72, $65, $73, $68, $4F, $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74, $75, $73
    Data.b $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $69, $6E, $69
    Data.b $74, $69, $61, $6C, $69, $7A, $65, $64, $20, $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $64, $69, $73, $70, $61, $74, $63, $68, $28, $27, $69, $6E, $69, $74, $69, $61
    Data.b $6C, $69, $7A, $65, $64, $27, $2C, $20, $7B, $20, $64, $61, $74, $61, $3A, $20, $31, $20, $7D, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $73, $74, $61, $74, $65, $2E, $6C
    Data.b $61, $73, $74, $45, $72, $72, $6F, $72, $2E, $63, $6F, $64, $65, $20, $21, $3D, $3D, $20, $27, $4E
    Data.b $4F, $4E, $45, $27, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $64, $69, $73
    Data.b $70, $61, $74, $63, $68, $28, $27, $65, $72, $72, $6F, $72, $27, $2C, $20, $73, $74, $61, $74, $65
    Data.b $2E, $6C, $61, $73, $74, $45, $72, $72, $6F, $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $7D, $0D, $0A, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $73, $74, $61, $74, $65, $2E, $72
    Data.b $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2E, $77, $61, $69, $74, $69, $6E, $67, $29
    Data.b $20, $6E, $6F, $74, $69, $66, $79, $55, $70, $64, $61, $74, $65, $41, $76, $61, $69, $6C, $61, $62
    Data.b $6C, $65, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $75
    Data.b $70, $64, $61, $74, $65, $4B, $65, $79, $20, $3D, $20, $27, $73, $70, $69, $64, $65, $72, $62, $61
    Data.b $73, $69, $63, $2D, $70, $77, $61, $2D, $75, $70, $64, $61, $74, $65, $64, $3A, $27, $20, $2B, $20
    Data.b $6C, $6F, $63, $61, $74, $69, $6F, $6E, $2E, $70, $61, $74, $68, $6E, $61, $6D, $65, $2E, $72, $65
    Data.b $70, $6C, $61, $63, $65, $28, $2F, $5B, $5E, $61, $2D, $7A, $30, $2D, $39, $5D, $2F, $67, $69, $2C
    Data.b $20, $27, $5F, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20
    Data.b $61, $70, $70, $6C, $69, $65, $64, $56, $65, $72, $73, $69, $6F, $6E, $20, $3D, $20, $73, $65, $73
    Data.b $73, $69, $6F, $6E, $53, $74, $6F, $72, $61, $67, $65, $2E, $67, $65, $74, $49, $74, $65, $6D, $28
    Data.b $75, $70, $64, $61, $74, $65, $4B, $65, $79, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $69
    Data.b $66, $20, $28, $61, $70, $70, $6C, $69, $65, $64, $56, $65, $72, $73, $69, $6F, $6E, $29, $20, $7B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $73, $65, $73, $73, $69, $6F, $6E, $53, $74, $6F
    Data.b $72, $61, $67, $65, $2E, $72, $65, $6D, $6F, $76, $65, $49, $74, $65, $6D, $28, $75, $70, $64, $61
    Data.b $74, $65, $4B, $65, $79, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $64, $69, $73
    Data.b $70, $61, $74, $63, $68, $28, $27, $75, $70, $64, $61, $74, $65, $41, $70, $70, $6C, $69, $65, $64
    Data.b $27, $2C, $20, $7B, $20, $6D, $65, $73, $73, $61, $67, $65, $3A, $20, $61, $70, $70, $6C, $69, $65
    Data.b $64, $56, $65, $72, $73, $69, $6F, $6E, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $7D, $0D, $0A, $20, $20, $20, $20, $7D, $29, $28, $29, $2E, $63, $61, $74, $63, $68, $28, $65, $72
    Data.b $72, $6F, $72, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74
    Data.b $65, $2E, $69, $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $50, $72, $6F, $6D, $69, $73, $65, $20
    Data.b $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $21
    Data.b $65, $72, $72, $6F, $72, $20, $7C, $7C, $20, $21, $65, $72, $72, $6F, $72, $2E, $72, $65, $70, $6F
    Data.b $72, $74, $65, $64, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E
    Data.b $73, $74, $20, $63, $6F, $64, $65, $20, $3D, $20, $65, $72, $72, $6F, $72, $2E, $6E, $61, $6D, $65
    Data.b $20, $3D, $3D, $3D, $20, $27, $54, $69, $6D, $65, $6F, $75, $74, $45, $72, $72, $6F, $72, $27, $20
    Data.b $3F, $20, $27, $54, $49, $4D, $45, $4F, $55, $54, $27, $20, $3A, $20, $66, $61, $69, $6C, $75, $72
    Data.b $65, $43, $6F, $64, $65, $28, $65, $72, $72, $6F, $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $63, $6F, $64, $65, $2C, $20, $63, $6F
    Data.b $64, $65, $20, $3D, $3D, $3D, $20, $27, $54, $49, $4D, $45, $4F, $55, $54, $27, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $3F, $20, $27, $5A, $65, $69, $74, $C3, $BC, $62, $65, $72
    Data.b $73, $63, $68, $72, $65, $69, $74, $75, $6E, $67, $20, $62, $65, $69, $20, $64, $65, $72, $20, $50
    Data.b $57, $41, $2D, $49, $6E, $69, $74, $69, $61, $6C, $69, $73, $69, $65, $72, $75, $6E, $67, $2E, $27
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $3A, $20, $27, $44, $69, $65, $20, $50
    Data.b $57, $41, $20, $6B, $6F, $6E, $6E, $74, $65, $20, $6E, $69, $63, $68, $74, $20, $69, $6E, $69, $74
    Data.b $69, $61, $6C, $69, $73, $69, $65, $72, $74, $20, $77, $65, $72, $64, $65, $6E, $2E, $27, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A
    Data.b $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20
    Data.b $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $75, $70, $64, $61
    Data.b $74, $65, $44, $69, $73, $70, $6C, $61, $79, $4D, $6F, $64, $65, $28, $29, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $69, $66, $20, $28, $6E, $61, $76, $69, $67, $61, $74, $6F, $72, $2E, $73, $74, $61
    Data.b $6E, $64, $61, $6C, $6F, $6E, $65, $20, $3D, $3D, $3D, $20, $74, $72, $75, $65, $29, $20, $72, $65
    Data.b $74, $75, $72, $6E, $20, $27, $73, $74, $61, $6E, $64, $61, $6C, $6F, $6E, $65, $27, $3B, $0D, $0A
    Data.b $20, $20, $20, $20, $66, $6F, $72, $20, $28, $63, $6F, $6E, $73, $74, $20, $6D, $6F, $64, $65, $20
    Data.b $6F, $66, $20, $5B, $27, $73, $74, $61, $6E, $64, $61, $6C, $6F, $6E, $65, $27, $2C, $20, $27, $66
    Data.b $75, $6C, $6C, $73, $63, $72, $65, $65, $6E, $27, $2C, $20, $27, $6D, $69, $6E, $69, $6D, $61, $6C
    Data.b $2D, $75, $69, $27, $2C, $20, $27, $77, $69, $6E, $64, $6F, $77, $2D, $63, $6F, $6E, $74, $72, $6F
    Data.b $6C, $73, $2D, $6F, $76, $65, $72, $6C, $61, $79, $27, $5D, $29, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $69, $66, $20, $28, $77, $69, $6E, $64, $6F, $77, $2E, $6D, $61, $74, $63, $68, $4D
    Data.b $65, $64, $69, $61, $20, $26, $26, $20, $77, $69, $6E, $64, $6F, $77, $2E, $6D, $61, $74, $63, $68
    Data.b $4D, $65, $64, $69, $61, $28, $27, $28, $64, $69, $73, $70, $6C, $61, $79, $2D, $6D, $6F, $64, $65
    Data.b $3A, $20, $27, $20, $2B, $20, $6D, $6F, $64, $65, $20, $2B, $20, $27, $29, $27, $29, $2E, $6D, $61
    Data.b $74, $63, $68, $65, $73, $29, $20, $72, $65, $74, $75, $72, $6E, $20, $6D, $6F, $64, $65, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $77, $69, $6E, $64
    Data.b $6F, $77, $2E, $6D, $61, $74, $63, $68, $4D, $65, $64, $69, $61, $20, $26, $26, $20, $77, $69, $6E
    Data.b $64, $6F, $77, $2E, $6D, $61, $74, $63, $68, $4D, $65, $64, $69, $61, $28, $27, $28, $64, $69, $73
    Data.b $70, $6C, $61, $79, $2D, $6D, $6F, $64, $65, $3A, $20, $62, $72, $6F, $77, $73, $65, $72, $29, $27
    Data.b $29, $2E, $6D, $61, $74, $63, $68, $65, $73, $29, $20, $72, $65, $74, $75, $72, $6E, $20, $27, $62
    Data.b $72, $6F, $77, $73, $65, $72, $27, $3B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E
    Data.b $20, $27, $75, $6E, $6B, $6E, $6F, $77, $6E, $27, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A
    Data.b $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $69, $73, $49, $6E, $73, $74, $61, $6C, $6C
    Data.b $65, $64, $28, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $6E
    Data.b $61, $76, $69, $67, $61, $74, $6F, $72, $2E, $73, $74, $61, $6E, $64, $61, $6C, $6F, $6E, $65, $20
    Data.b $3D, $3D, $3D, $20, $74, $72, $75, $65, $20, $7C, $7C, $0D, $0A, $20, $20, $20, $20, $20, $20, $42
    Data.b $6F, $6F, $6C, $65, $61, $6E, $28, $77, $69, $6E, $64, $6F, $77, $2E, $6D, $61, $74, $63, $68, $4D
    Data.b $65, $64, $69, $61, $20, $26, $26, $20, $77, $69, $6E, $64, $6F, $77, $2E, $6D, $61, $74, $63, $68
    Data.b $4D, $65, $64, $69, $61, $28, $27, $28, $64, $69, $73, $70, $6C, $61, $79, $2D, $6D, $6F, $64, $65
    Data.b $3A, $20, $73, $74, $61, $6E, $64, $61, $6C, $6F, $6E, $65, $29, $27, $29, $2E, $6D, $61, $74, $63
    Data.b $68, $65, $73, $29, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E, $63
    Data.b $74, $69, $6F, $6E, $20, $63, $68, $65, $63, $6B, $46, $6F, $72, $55, $70, $64, $61, $74, $65, $28
    Data.b $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $21, $73, $74, $61, $74, $65, $2E
    Data.b $69, $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $64, $20, $7C, $7C, $20, $21, $73, $74, $61, $74
    Data.b $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $29, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $4E, $4F, $54, $5F, $49
    Data.b $4E, $49, $54, $49, $41, $4C, $49, $5A, $45, $44, $27, $2C, $20, $27, $50, $57, $41, $3A, $3A, $49
    Data.b $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $28, $29, $20, $6D, $75, $73, $73, $20, $7A, $75, $65
    Data.b $72, $73, $74, $20, $65, $72, $66, $6F, $6C, $67, $72, $65, $69, $63, $68, $20, $61, $62, $67, $65
    Data.b $73, $63, $68, $6C, $6F, $73, $73, $65, $6E, $20, $77, $65, $72, $64, $65, $6E, $2E, $27, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $73, $74
    Data.b $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63, $6B, $29, $20, $7B, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $4F, $50, $45, $52
    Data.b $41, $54, $49, $4F, $4E, $5F, $49, $4E, $5F, $50, $52, $4F, $47, $52, $45, $53, $53, $27, $2C, $20
    Data.b $27, $45, $69, $6E, $65, $20, $41, $6B, $74, $75, $61, $6C, $69, $73, $69, $65, $72, $75, $6E, $67
    Data.b $73, $70, $72, $C3, $BC, $66, $75, $6E, $67, $20, $6C, $C3, $A4, $75, $66, $74, $20, $62, $65, $72
    Data.b $65, $69, $74, $73, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75
    Data.b $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20
    Data.b $20, $20, $73, $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63, $6B, $20
    Data.b $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $72
    Data.b $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2E, $75, $70, $64, $61, $74, $65, $28, $29
    Data.b $2E, $74, $68, $65, $6E, $28, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $63, $6F, $6E, $73, $74, $20, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $20
    Data.b $3D, $20, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $72, $65, $67, $69, $73, $74, $72
    Data.b $61, $74, $69, $6F, $6E, $2E, $77, $61, $69, $74, $69, $6E, $67, $29, $20, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $6E, $6F, $74, $69, $66, $79, $55, $70, $64, $61, $74, $65, $41, $76
    Data.b $61, $69, $6C, $61, $62, $6C, $65, $28, $74, $72, $75, $65, $29, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63
    Data.b $6B, $20, $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $20, $65
    Data.b $6C, $73, $65, $20, $69, $66, $20, $28, $21, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F
    Data.b $6E, $2E, $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E, $67, $29, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $64, $69, $73, $70, $61, $74, $63, $68, $28, $27, $6E, $6F, $55, $70, $64
    Data.b $61, $74, $65, $27, $2C, $20, $7B, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $73, $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63, $6B, $20, $3D, $20
    Data.b $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $20, $65, $6C, $73, $65, $20
    Data.b $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $69, $6E, $73
    Data.b $74, $61, $6C, $6C, $69, $6E, $67, $20, $3D, $20, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69
    Data.b $6F, $6E, $2E, $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E, $67, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $74, $69, $6D, $65, $72, $20, $3D, $20, $77, $69
    Data.b $6E, $64, $6F, $77, $2E, $73, $65, $74, $54, $69, $6D, $65, $6F, $75, $74, $28, $28, $29, $20, $3D
    Data.b $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $73
    Data.b $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63, $6B, $29, $20, $7B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F
    Data.b $72, $28, $27, $54, $49, $4D, $45, $4F, $55, $54, $27, $2C, $20, $27, $5A, $65, $69, $74, $C3, $BC
    Data.b $62, $65, $72, $73, $63, $68, $72, $65, $69, $74, $75, $6E, $67, $20, $62, $65, $69, $20, $64, $65
    Data.b $72, $20, $41, $6B, $74, $75, $61, $6C, $69, $73, $69, $65, $72, $75, $6E, $67, $73, $70, $72, $C3
    Data.b $BC, $66, $75, $6E, $67, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $73, $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63, $6B
    Data.b $20, $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $7D, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $2C, $20, $52, $45, $41, $44, $59, $5F
    Data.b $54, $49, $4D, $45, $4F, $55, $54, $5F, $4D, $53, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E, $67, $2E, $61, $64, $64, $45, $76, $65, $6E
    Data.b $74, $4C, $69, $73, $74, $65, $6E, $65, $72, $28, $27, $73, $74, $61, $74, $65, $63, $68, $61, $6E
    Data.b $67, $65, $27, $2C, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $69, $66, $20, $28, $21, $73, $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74
    Data.b $65, $43, $68, $65, $63, $6B, $29, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E
    Data.b $67, $2E, $73, $74, $61, $74, $65, $20, $3D, $3D, $3D, $20, $27, $69, $6E, $73, $74, $61, $6C, $6C
    Data.b $65, $64, $27, $20, $26, $26, $20, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2E
    Data.b $77, $61, $69, $74, $69, $6E, $67, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $77, $69, $6E, $64, $6F, $77, $2E, $63, $6C, $65, $61, $72, $54, $69, $6D, $65
    Data.b $6F, $75, $74, $28, $74, $69, $6D, $65, $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $6E, $6F, $74, $69, $66, $79, $55, $70, $64, $61, $74, $65, $41, $76, $61
    Data.b $69, $6C, $61, $62, $6C, $65, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $73, $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63, $6B
    Data.b $20, $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $7D, $20, $65, $6C, $73, $65, $20, $69, $66, $20, $28, $69, $6E, $73, $74, $61, $6C, $6C, $69, $6E
    Data.b $67, $2E, $73, $74, $61, $74, $65, $20, $3D, $3D, $3D, $20, $27, $72, $65, $64, $75, $6E, $64, $61
    Data.b $6E, $74, $27, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $77, $69, $6E, $64, $6F, $77, $2E, $63, $6C, $65, $61, $72, $54, $69, $6D, $65, $6F, $75, $74, $28
    Data.b $74, $69, $6D, $65, $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $53, $45, $52, $56, $49, $43, $45, $5F, $57
    Data.b $4F, $52, $4B, $45, $52, $27, $2C, $20, $27, $44, $69, $65, $20, $53, $65, $72, $76, $69, $63, $65
    Data.b $2D, $57, $6F, $72, $6B, $65, $72, $2D, $41, $6B, $74, $75, $61, $6C, $69, $73, $69, $65, $72, $75
    Data.b $6E, $67, $20, $69, $73, $74, $20, $66, $65, $68, $6C, $67, $65, $73, $63, $68, $6C, $61, $67, $65
    Data.b $6E, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $73
    Data.b $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74, $65, $43, $68, $65, $63, $6B, $20, $3D, $20, $6E
    Data.b $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $0D
    Data.b $0A, $20, $20, $20, $20, $7D, $29, $2E, $63, $61, $74, $63, $68, $28, $28, $29, $20, $3D, $3E, $20
    Data.b $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $75, $70, $64, $61, $74
    Data.b $65, $43, $68, $65, $63, $6B, $20, $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $53, $45, $52, $56, $49, $43, $45, $5F
    Data.b $57, $4F, $52, $4B, $45, $52, $27, $2C, $20, $27, $44, $69, $65, $20, $41, $6B, $74, $75, $61, $6C
    Data.b $69, $73, $69, $65, $72, $75, $6E, $67, $73, $70, $72, $C3, $BC, $66, $75, $6E, $67, $20, $69, $73
    Data.b $74, $20, $66, $65, $68, $6C, $67, $65, $73, $63, $68, $6C, $61, $67, $65, $6E, $2E, $27, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72
    Data.b $6E, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75
    Data.b $6E, $63, $74, $69, $6F, $6E, $20, $61, $70, $70, $6C, $79, $55, $70, $64, $61, $74, $65, $28, $29
    Data.b $20, $7B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $21, $73, $74, $61, $74, $65, $2E, $69
    Data.b $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $64, $20, $7C, $7C, $20, $21, $73, $74, $61, $74, $65
    Data.b $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $29, $20, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $4E, $4F, $54, $5F, $49, $4E
    Data.b $49, $54, $49, $41, $4C, $49, $5A, $45, $44, $27, $2C, $20, $27, $50, $57, $41, $3A, $3A, $49, $6E
    Data.b $69, $74, $69, $61, $6C, $69, $7A, $65, $28, $29, $20, $6D, $75, $73, $73, $20, $7A, $75, $65, $72
    Data.b $73, $74, $20, $65, $72, $66, $6F, $6C, $67, $72, $65, $69, $63, $68, $20, $61, $62, $67, $65, $73
    Data.b $63, $68, $6C, $6F, $73, $73, $65, $6E, $20, $77, $65, $72, $64, $65, $6E, $2E, $27, $29, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $77
    Data.b $61, $69, $74, $69, $6E, $67, $20, $3D, $20, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73
    Data.b $74, $72, $61, $74, $69, $6F, $6E, $2E, $77, $61, $69, $74, $69, $6E, $67, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $69, $66, $20, $28, $21, $77, $61, $69, $74, $69, $6E, $67, $29, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $55, $50, $44, $41, $54
    Data.b $45, $5F, $55, $4E, $41, $56, $41, $49, $4C, $41, $42, $4C, $45, $27, $2C, $20, $27, $45, $73, $20
    Data.b $77, $61, $72, $74, $65, $74, $20, $6B, $65, $69, $6E, $65, $20, $50, $57, $41, $2D, $41, $6B, $74
    Data.b $75, $61, $6C, $69, $73, $69, $65, $72, $75, $6E, $67, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $73, $74, $61, $74, $65, $2E, $61
    Data.b $70, $70, $6C, $79, $52, $65, $71, $75, $65, $73, $74, $65, $64, $29, $20, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $4F, $50, $45, $52, $41, $54
    Data.b $49, $4F, $4E, $5F, $49, $4E, $5F, $50, $52, $4F, $47, $52, $45, $53, $53, $27, $2C, $20, $27, $44
    Data.b $69, $65, $20, $41, $6B, $74, $75, $61, $6C, $69, $73, $69, $65, $72, $75, $6E, $67, $20, $77, $69
    Data.b $72, $64, $20, $62, $65, $72, $65, $69, $74, $73, $20, $C3, $BC, $62, $65, $72, $6E, $6F, $6D, $6D
    Data.b $65, $6E, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E
    Data.b $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20
    Data.b $73, $74, $61, $74, $65, $2E, $61, $70, $70, $6C, $79, $52, $65, $71, $75, $65, $73, $74, $65, $64
    Data.b $20, $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $73, $65, $6E, $64, $57, $6F
    Data.b $72, $6B, $65, $72, $4D, $65, $73, $73, $61, $67, $65, $28, $77, $61, $69, $74, $69, $6E, $67, $2C
    Data.b $20, $7B, $20, $74, $79, $70, $65, $3A, $20, $27, $53, $42, $5F, $50, $57, $41, $5F, $41, $43, $54
    Data.b $49, $56, $41, $54, $45, $27, $20, $7D, $2C, $20, $53, $54, $41, $54, $55, $53, $5F, $54, $49, $4D
    Data.b $45, $4F, $55, $54, $5F, $4D, $53, $29, $2E, $74, $68, $65, $6E, $28, $72, $65, $73, $75, $6C, $74
    Data.b $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $21, $72, $65
    Data.b $73, $75, $6C, $74, $2E, $61, $63, $63, $65, $70, $74, $65, $64, $29, $20, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $61, $70, $70, $6C, $79, $52, $65, $71
    Data.b $75, $65, $73, $74, $65, $64, $20, $3D, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $63, $6F, $64, $65, $20, $3D, $20, $72, $65
    Data.b $73, $75, $6C, $74, $2E, $63, $6F, $64, $65, $20, $3D, $3D, $3D, $20, $27, $4D, $55, $4C, $54, $49
    Data.b $50, $4C, $45, $5F, $43, $4C, $49, $45, $4E, $54, $53, $27, $20, $3F, $20, $27, $4D, $55, $4C, $54
    Data.b $49, $50, $4C, $45, $5F, $43, $4C, $49, $45, $4E, $54, $53, $27, $20, $3A, $20, $27, $53, $45, $52
    Data.b $56, $49, $43, $45, $5F, $57, $4F, $52, $4B, $45, $52, $27, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $63, $6F, $64, $65, $2C, $20, $63, $6F
    Data.b $64, $65, $20, $3D, $3D, $3D, $20, $27, $4D, $55, $4C, $54, $49, $50, $4C, $45, $5F, $43, $4C, $49
    Data.b $45, $4E, $54, $53, $27, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $3F, $20, $27
    Data.b $53, $63, $68, $6C, $69, $65, $C3, $9F, $65, $20, $64, $69, $65, $20, $77, $65, $69, $74, $65, $72
    Data.b $65, $6E, $20, $41, $70, $70, $2D, $54, $61, $62, $73, $2C, $20, $62, $65, $76, $6F, $72, $20, $64
    Data.b $75, $20, $64, $69, $65, $20, $41, $6B, $74, $75, $61, $6C, $69, $73, $69, $65, $72, $75, $6E, $67
    Data.b $20, $C3, $BC, $62, $65, $72, $6E, $69, $6D, $6D, $73, $74, $2E, $27, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $3A, $20, $27, $44, $65, $72, $20, $77, $61, $72, $74, $65, $6E, $64
    Data.b $65, $20, $53, $65, $72, $76, $69, $63, $65, $20, $57, $6F, $72, $6B, $65, $72, $20, $68, $61, $74
    Data.b $20, $64, $69, $65, $20, $41, $6B, $74, $75, $61, $6C, $69, $73, $69, $65, $72, $75, $6E, $67, $20
    Data.b $61, $62, $67, $65, $6C, $65, $68, $6E, $74, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $61, $70, $70, $6C, $79, $56, $65
    Data.b $72, $73, $69, $6F, $6E, $20, $3D, $20, $72, $65, $73, $75, $6C, $74, $2E, $63, $61, $63, $68, $65
    Data.b $56, $65, $72, $73, $69, $6F, $6E, $20, $7C, $7C, $20, $27, $27, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $77, $69, $6E, $64, $6F, $77, $2E, $73, $65, $74, $54, $69, $6D, $65, $6F, $75, $74, $28
    Data.b $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $69, $66, $20
    Data.b $28, $21, $73, $74, $61, $74, $65, $2E, $61, $70, $70, $6C, $79, $52, $65, $71, $75, $65, $73, $74
    Data.b $65, $64, $29, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $73, $74, $61, $74, $65, $2E, $61, $70, $70, $6C, $79, $52, $65, $71, $75, $65, $73, $74, $65
    Data.b $64, $20, $3D, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $54, $49, $4D, $45, $4F, $55, $54, $27, $2C, $20
    Data.b $27, $44, $65, $72, $20, $6E, $65, $75, $65, $20, $53, $65, $72, $76, $69, $63, $65, $20, $57, $6F
    Data.b $72, $6B, $65, $72, $20, $68, $61, $74, $20, $64, $69, $65, $20, $53, $65, $69, $74, $65, $20, $6E
    Data.b $69, $63, $68, $74, $20, $C3, $BC, $62, $65, $72, $6E, $6F, $6D, $6D, $65, $6E, $3B, $20, $6C, $61
    Data.b $64, $65, $20, $64, $69, $65, $20, $53, $65, $69, $74, $65, $20, $6E, $65, $75, $2E, $27, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $2C, $20, $52, $45, $41, $44, $59, $5F, $54, $49, $4D
    Data.b $45, $4F, $55, $54, $5F, $4D, $53, $29, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $29, $2E, $63, $61
    Data.b $74, $63, $68, $28, $65, $72, $72, $6F, $72, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $73, $74, $61, $74, $65, $2E, $61, $70, $70, $6C, $79, $52, $65, $71, $75, $65, $73, $74
    Data.b $65, $64, $20, $3D, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63
    Data.b $6F, $6E, $73, $74, $20, $63, $6F, $64, $65, $20, $3D, $20, $65, $72, $72, $6F, $72, $2E, $6E, $61
    Data.b $6D, $65, $20, $3D, $3D, $3D, $20, $27, $54, $69, $6D, $65, $6F, $75, $74, $45, $72, $72, $6F, $72
    Data.b $27, $20, $3F, $20, $27, $54, $49, $4D, $45, $4F, $55, $54, $27, $20, $3A, $20, $27, $53, $45, $52
    Data.b $56, $49, $43, $45, $5F, $57, $4F, $52, $4B, $45, $52, $27, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $63, $6F, $64, $65, $2C, $20, $27, $44, $69, $65
    Data.b $20, $41, $6B, $74, $75, $61, $6C, $69, $73, $69, $65, $72, $75, $6E, $67, $20, $6B, $6F, $6E, $6E
    Data.b $74, $65, $20, $6E, $69, $63, $68, $74, $20, $61, $6E, $20, $64, $65, $6E, $20, $53, $65, $72, $76
    Data.b $69, $63, $65, $20, $57, $6F, $72, $6B, $65, $72, $20, $C3, $BC, $62, $65, $72, $6D, $69, $74, $74
    Data.b $65, $6C, $74, $20, $77, $65, $72, $64, $65, $6E, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20
    Data.b $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $74, $72, $75, $65
    Data.b $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E
    Data.b $20, $68, $61, $6E, $64, $6C, $65, $44, $69, $72, $74, $79, $55, $6E, $6C, $6F, $61, $64, $28, $65
    Data.b $76, $65, $6E, $74, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $21, $73, $74
    Data.b $61, $74, $65, $2E, $64, $69, $72, $74, $79, $47, $75, $61, $72, $64, $29, $20, $72, $65, $74, $75
    Data.b $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $65, $76, $65, $6E, $74, $2E, $70, $72, $65, $76, $65
    Data.b $6E, $74, $44, $65, $66, $61, $75, $6C, $74, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $65, $76
    Data.b $65, $6E, $74, $2E, $72, $65, $74, $75, $72, $6E, $56, $61, $6C, $75, $65, $20, $3D, $20, $27, $27
    Data.b $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E
    Data.b $20, $73, $65, $74, $44, $69, $72, $74, $79, $47, $75, $61, $72, $64, $28, $65, $6E, $61, $62, $6C
    Data.b $65, $64, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $6E, $65, $78
    Data.b $74, $20, $3D, $20, $42, $6F, $6F, $6C, $65, $61, $6E, $28, $65, $6E, $61, $62, $6C, $65, $64, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $6E, $65, $78, $74, $20, $3D, $3D, $3D, $20
    Data.b $73, $74, $61, $74, $65, $2E, $64, $69, $72, $74, $79, $47, $75, $61, $72, $64, $29, $20, $72, $65
    Data.b $74, $75, $72, $6E, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28
    Data.b $6E, $65, $78, $74, $29, $20, $77, $69, $6E, $64, $6F, $77, $2E, $61, $64, $64, $45, $76, $65, $6E
    Data.b $74, $4C, $69, $73, $74, $65, $6E, $65, $72, $28, $27, $62, $65, $66, $6F, $72, $65, $75, $6E, $6C
    Data.b $6F, $61, $64, $27, $2C, $20, $68, $61, $6E, $64, $6C, $65, $44, $69, $72, $74, $79, $55, $6E, $6C
    Data.b $6F, $61, $64, $29, $3B, $0D, $0A, $20, $20, $20, $20, $65, $6C, $73, $65, $20, $77, $69, $6E, $64
    Data.b $6F, $77, $2E, $72, $65, $6D, $6F, $76, $65, $45, $76, $65, $6E, $74, $4C, $69, $73, $74, $65, $6E
    Data.b $65, $72, $28, $27, $62, $65, $66, $6F, $72, $65, $75, $6E, $6C, $6F, $61, $64, $27, $2C, $20, $68
    Data.b $61, $6E, $64, $6C, $65, $44, $69, $72, $74, $79, $55, $6E, $6C, $6F, $61, $64, $29, $3B, $0D, $0A
    Data.b $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $64, $69, $72, $74, $79, $47, $75, $61, $72, $64
    Data.b $20, $3D, $20, $6E, $65, $78, $74, $3B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E
    Data.b $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $66, $75, $6E
    Data.b $63, $74, $69, $6F, $6E, $20, $67, $65, $74, $44, $69, $72, $74, $79, $47, $75, $61, $72, $64, $28
    Data.b $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $73, $74, $61, $74
    Data.b $65, $2E, $64, $69, $72, $74, $79, $47, $75, $61, $72, $64, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A
    Data.b $0D, $0A, $20, $20, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $72, $65, $6C, $6F, $61, $64, $50
    Data.b $61, $67, $65, $28, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $77, $69, $6E
    Data.b $64, $6F, $77, $2E, $6C, $6F, $63, $61, $74, $69, $6F, $6E, $20, $26, $26, $20, $74, $79, $70, $65
    Data.b $6F, $66, $20, $77, $69, $6E, $64, $6F, $77, $2E, $6C, $6F, $63, $61, $74, $69, $6F, $6E, $2E, $72
    Data.b $65, $6C, $6F, $61, $64, $20, $3D, $3D, $3D, $20, $27, $66, $75, $6E, $63, $74, $69, $6F, $6E, $27
    Data.b $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $77, $69, $6E, $64, $6F, $77, $2E, $6C, $6F
    Data.b $63, $61, $74, $69, $6F, $6E, $2E, $72, $65, $6C, $6F, $61, $64, $28, $29, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $7D, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $63, $6F, $6E, $73, $74, $20
    Data.b $62, $72, $69, $64, $67, $65, $20, $3D, $20, $7B, $0D, $0A, $20, $20, $20, $20, $61, $70, $70, $56
    Data.b $65, $72, $73, $69, $6F, $6E, $3A, $20, $41, $50, $50, $5F, $56, $45, $52, $53, $49, $4F, $4E, $2C
    Data.b $0D, $0A, $20, $20, $20, $20, $62, $75, $69, $6C, $64, $65, $72, $56, $65, $72, $73, $69, $6F, $6E
    Data.b $3A, $20, $42, $55, $49, $4C, $44, $45, $52, $5F, $56, $45, $52, $53, $49, $4F, $4E, $2C, $0D, $0A
    Data.b $20, $20, $20, $20, $67, $65, $74, $20, $6C, $61, $73, $74, $45, $72, $72, $6F, $72, $28, $29, $20
    Data.b $7B, $20, $72, $65, $74, $75, $72, $6E, $20, $73, $74, $61, $74, $65, $2E, $6C, $61, $73, $74, $45
    Data.b $72, $72, $6F, $72, $3B, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $67, $65, $74, $20, $6F, $66
    Data.b $66, $6C, $69, $6E, $65, $52, $65, $61, $64, $79, $28, $29, $20, $7B, $20, $72, $65, $74, $75, $72
    Data.b $6E, $20, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $52, $65, $61, $64, $79
    Data.b $3B, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $73, $65, $74, $44, $69, $73, $70, $61, $74, $63
    Data.b $68, $65, $72, $28, $65, $76, $65, $6E, $74, $49, $64, $73, $2C, $20, $65, $72, $72, $6F, $72, $49
    Data.b $64, $73, $2C, $20, $64, $69, $73, $70, $61, $74, $63, $68, $65, $72, $29, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $65, $76, $65, $6E, $74, $49, $64, $73, $20
    Data.b $3D, $20, $65, $76, $65, $6E, $74, $49, $64, $73, $20, $7C, $7C, $20, $7B, $7D, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $65, $72, $72, $6F, $72, $49, $64, $73, $20
    Data.b $3D, $20, $65, $72, $72, $6F, $72, $49, $64, $73, $20, $7C, $7C, $20, $7B, $7D, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $64, $69, $73, $70, $61, $74, $63, $68, $65
    Data.b $72, $20, $3D, $20, $64, $69, $73, $70, $61, $74, $63, $68, $65, $72, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $77, $68, $69, $6C, $65, $20, $28, $73, $74, $61, $74, $65, $2E, $71, $75, $65, $75
    Data.b $65, $2E, $6C, $65, $6E, $67, $74, $68, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $63, $6F, $6E, $73, $74, $20, $5B, $6E, $61, $6D, $65, $2C, $20, $64, $65, $74, $61, $69, $6C
    Data.b $5D, $20, $3D, $20, $73, $74, $61, $74, $65, $2E, $71, $75, $65, $75, $65, $2E, $73, $68, $69, $66
    Data.b $74, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $64, $69, $73, $70, $61, $74
    Data.b $63, $68, $28, $6E, $61, $6D, $65, $2C, $20, $64, $65, $74, $61, $69, $6C, $29, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20
    Data.b $73, $75, $70, $70, $6F, $72, $74, $65, $64, $28, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $63, $6F, $6E, $73, $74, $20, $75, $6E, $73, $75, $70, $70, $6F, $72, $74, $65, $64, $20, $3D
    Data.b $20, $68, $61, $73, $50, $77, $61, $53, $75, $70, $70, $6F, $72, $74, $28, $29, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $69, $66, $20, $28, $75, $6E, $73, $75, $70, $70, $6F, $72, $74, $65, $64
    Data.b $20, $3D, $3D, $3D, $20, $27, $49, $4E, $53, $45, $43, $55, $52, $45, $5F, $43, $4F, $4E, $54, $45
    Data.b $58, $54, $27, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $73, $65, $74, $45
    Data.b $72, $72, $6F, $72, $28, $75, $6E, $73, $75, $70, $70, $6F, $72, $74, $65, $64, $2C, $20, $27, $50
    Data.b $57, $41, $2D, $46, $75, $6E, $6B, $74, $69, $6F, $6E, $65, $6E, $20, $62, $65, $6E, $C3, $B6, $74
    Data.b $69, $67, $65, $6E, $20, $65, $69, $6E, $65, $6E, $20, $73, $69, $63, $68, $65, $72, $65, $6E, $20
    Data.b $42, $72, $6F, $77, $73, $65, $72, $2D, $4B, $6F, $6E, $74, $65, $78, $74, $2E, $27, $29, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73
    Data.b $65, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $20, $20, $69
    Data.b $66, $20, $28, $75, $6E, $73, $75, $70, $70, $6F, $72, $74, $65, $64, $29, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $75, $6E, $73, $75
    Data.b $70, $70, $6F, $72, $74, $65, $64, $2C, $20, $27, $53, $65, $72, $76, $69, $63, $65, $20, $57, $6F
    Data.b $72, $6B, $65, $72, $20, $6F, $64, $65, $72, $20, $43, $61, $63, $68, $65, $20, $53, $74, $6F, $72
    Data.b $61, $67, $65, $20, $77, $65, $72, $64, $65, $6E, $20, $6E, $69, $63, $68, $74, $20, $75, $6E, $74
    Data.b $65, $72, $73, $74, $C3, $BC, $74, $7A, $74, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20
    Data.b $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $69
    Data.b $6E, $69, $74, $69, $61, $6C, $69, $7A, $65, $2C, $0D, $0A, $20, $20, $20, $20, $6F, $6E, $6C, $69
    Data.b $6E, $65, $28, $29, $20, $7B, $20, $72, $65, $74, $75, $72, $6E, $20, $73, $74, $61, $74, $65, $2E
    Data.b $6F, $6E, $6C, $69, $6E, $65, $3B, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $69, $6E, $73, $74
    Data.b $61, $6C, $6C, $65, $64, $3A, $20, $69, $73, $49, $6E, $73, $74, $61, $6C, $6C, $65, $64, $2C, $0D
    Data.b $0A, $20, $20, $20, $20, $63, $61, $6E, $49, $6E, $73, $74, $61, $6C, $6C, $28, $29, $20, $7B, $20
    Data.b $72, $65, $74, $75, $72, $6E, $20, $42, $6F, $6F, $6C, $65, $61, $6E, $28, $73, $74, $61, $74, $65
    Data.b $2E, $69, $6E, $73, $74, $61, $6C, $6C, $50, $72, $6F, $6D, $70, $74, $29, $3B, $20, $7D, $2C, $0D
    Data.b $0A, $20, $20, $20, $20, $69, $6E, $73, $74, $61, $6C, $6C, $28, $29, $20, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $69, $66, $20, $28, $21, $73, $74, $61, $74, $65, $2E, $69, $6E, $73, $74, $61
    Data.b $6C, $6C, $50, $72, $6F, $6D, $70, $74, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $49, $4E, $53, $54, $41, $4C, $4C, $5F, $55
    Data.b $4E, $41, $56, $41, $49, $4C, $41, $42, $4C, $45, $27, $2C, $20, $27, $44, $69, $65, $73, $65, $72
    Data.b $20, $42, $72, $6F, $77, $73, $65, $72, $20, $73, $74, $65, $6C, $6C, $74, $20, $6B, $65, $69, $6E
    Data.b $65, $6E, $20, $70, $72, $6F, $67, $72, $61, $6D, $6D, $61, $74, $69, $73, $63, $68, $65, $6E, $20
    Data.b $49, $6E, $73, $74, $61, $6C, $6C, $61, $74, $69, $6F, $6E, $73, $64, $69, $61, $6C, $6F, $67, $20
    Data.b $62, $65, $72, $65, $69, $74, $3B, $20, $6E, $75, $74, $7A, $65, $20, $64, $69, $65, $20, $42, $72
    Data.b $6F, $77, $73, $65, $72, $2D, $49, $6E, $73, $74, $61, $6C, $6C, $61, $74, $69, $6F, $6E, $2E, $27
    Data.b $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $66
    Data.b $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $63, $6F, $6E, $73, $74, $20, $70, $72, $6F, $6D, $70, $74, $20, $3D, $20, $73, $74, $61
    Data.b $74, $65, $2E, $69, $6E, $73, $74, $61, $6C, $6C, $50, $72, $6F, $6D, $70, $74, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $69, $6E, $73, $74, $61, $6C, $6C, $50, $72
    Data.b $6F, $6D, $70, $74, $20, $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $74, $72, $79, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74
    Data.b $20, $63, $68, $6F, $69, $63, $65, $20, $3D, $20, $70, $72, $6F, $6D, $70, $74, $2E, $70, $72, $6F
    Data.b $6D, $70, $74, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $50, $72, $6F, $6D
    Data.b $69, $73, $65, $2E, $72, $65, $73, $6F, $6C, $76, $65, $28, $63, $68, $6F, $69, $63, $65, $29, $2E
    Data.b $74, $68, $65, $6E, $28, $28, $29, $20, $3D, $3E, $20, $70, $72, $6F, $6D, $70, $74, $2E, $75, $73
    Data.b $65, $72, $43, $68, $6F, $69, $63, $65, $29, $2E, $74, $68, $65, $6E, $28, $72, $65, $73, $75, $6C
    Data.b $74, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $69, $66
    Data.b $20, $28, $72, $65, $73, $75, $6C, $74, $20, $26, $26, $20, $72, $65, $73, $75, $6C, $74, $2E, $6F
    Data.b $75, $74, $63, $6F, $6D, $65, $20, $3D, $3D, $3D, $20, $27, $61, $63, $63, $65, $70, $74, $65, $64
    Data.b $27, $29, $20, $64, $69, $73, $70, $61, $74, $63, $68, $28, $27, $69, $6E, $73, $74, $61, $6C, $6C
    Data.b $41, $63, $63, $65, $70, $74, $65, $64, $27, $2C, $20, $7B, $7D, $29, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $65, $6C, $73, $65, $20, $64, $69, $73, $70, $61, $74, $63, $68
    Data.b $28, $27, $69, $6E, $73, $74, $61, $6C, $6C, $44, $69, $73, $6D, $69, $73, $73, $65, $64, $27, $2C
    Data.b $20, $7B, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $29, $2E, $63, $61
    Data.b $74, $63, $68, $28, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $73, $65, $74, $45, $72, $72, $6F, $72, $28, $27, $55, $4E, $4B, $4E, $4F, $57, $4E
    Data.b $27, $2C, $20, $27, $44, $65, $72, $20, $49, $6E, $73, $74, $61, $6C, $6C, $61, $74, $69, $6F, $6E
    Data.b $73, $64, $69, $61, $6C, $6F, $67, $20, $6B, $6F, $6E, $6E, $74, $65, $20, $6E, $69, $63, $68, $74
    Data.b $20, $61, $62, $67, $65, $73, $63, $68, $6C, $6F, $73, $73, $65, $6E, $20, $77, $65, $72, $64, $65
    Data.b $6E, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $74, $72, $75, $65, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $20, $63, $61, $74, $63, $68, $20, $28, $65, $72, $72
    Data.b $6F, $72, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74
    Data.b $20, $63, $6F, $64, $65, $20, $3D, $20, $66, $61, $69, $6C, $75, $72, $65, $43, $6F, $64, $65, $28
    Data.b $65, $72, $72, $6F, $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $73, $65, $74
    Data.b $45, $72, $72, $6F, $72, $28, $63, $6F, $64, $65, $2C, $20, $63, $6F, $64, $65, $20, $3D, $3D, $3D
    Data.b $20, $27, $55, $53, $45, $52, $5F, $41, $43, $54, $49, $56, $41, $54, $49, $4F, $4E, $5F, $52, $45
    Data.b $51, $55, $49, $52, $45, $44, $27, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $3F
    Data.b $20, $27, $44, $65, $72, $20, $49, $6E, $73, $74, $61, $6C, $6C, $61, $74, $69, $6F, $6E, $73, $64
    Data.b $69, $61, $6C, $6F, $67, $20, $6D, $75, $73, $73, $20, $64, $69, $72, $65, $6B, $74, $20, $61, $75
    Data.b $73, $20, $65, $69, $6E, $65, $72, $20, $42, $65, $6E, $75, $74, $7A, $65, $72, $61, $6B, $74, $69
    Data.b $6F, $6E, $20, $67, $65, $73, $74, $61, $72, $74, $65, $74, $20, $77, $65, $72, $64, $65, $6E, $2E
    Data.b $27, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $3A, $20, $27, $44, $65, $72, $20
    Data.b $49, $6E, $73, $74, $61, $6C, $6C, $61, $74, $69, $6F, $6E, $73, $64, $69, $61, $6C, $6F, $67, $20
    Data.b $6B, $6F, $6E, $6E, $74, $65, $20, $6E, $69, $63, $68, $74, $20, $67, $65, $C3, $B6, $66, $66, $6E
    Data.b $65, $74, $20, $77, $65, $72, $64, $65, $6E, $2E, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $6F
    Data.b $66, $66, $6C, $69, $6E, $65, $53, $74, $61, $74, $75, $73, $28, $29, $20, $7B, $20, $72, $65, $74
    Data.b $75, $72, $6E, $20, $73, $74, $61, $74, $65, $2E, $6F, $66, $66, $6C, $69, $6E, $65, $52, $65, $61
    Data.b $64, $79, $3B, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $64, $69, $73, $70, $6C, $61, $79, $4D
    Data.b $6F, $64, $65, $3A, $20, $75, $70, $64, $61, $74, $65, $44, $69, $73, $70, $6C, $61, $79, $4D, $6F
    Data.b $64, $65, $2C, $0D, $0A, $20, $20, $20, $20, $63, $68, $65, $63, $6B, $46, $6F, $72, $55, $70, $64
    Data.b $61, $74, $65, $2C, $0D, $0A, $20, $20, $20, $20, $68, $61, $73, $55, $70, $64, $61, $74, $65, $28
    Data.b $29, $20, $7B, $20, $72, $65, $74, $75, $72, $6E, $20, $42, $6F, $6F, $6C, $65, $61, $6E, $28, $73
    Data.b $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $20, $26, $26
    Data.b $20, $73, $74, $61, $74, $65, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2E
    Data.b $77, $61, $69, $74, $69, $6E, $67, $29, $3B, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $61, $70
    Data.b $70, $6C, $79, $55, $70, $64, $61, $74, $65, $2C, $0D, $0A, $20, $20, $20, $20, $73, $65, $74, $44
    Data.b $69, $72, $74, $79, $47, $75, $61, $72, $64, $2C, $0D, $0A, $20, $20, $20, $20, $67, $65, $74, $44
    Data.b $69, $72, $74, $79, $47, $75, $61, $72, $64, $2C, $0D, $0A, $20, $20, $20, $20, $72, $65, $6C, $6F
    Data.b $61, $64, $50, $61, $67, $65, $2C, $0D, $0A, $20, $20, $20, $20, $76, $65, $72, $73, $69, $6F, $6E
    Data.b $28, $29, $20, $7B, $20, $72, $65, $74, $75, $72, $6E, $20, $41, $50, $50, $5F, $56, $45, $52, $53
    Data.b $49, $4F, $4E, $3B, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $62, $75, $69, $6C, $64, $65, $72
    Data.b $56, $65, $72, $73, $69, $6F, $6E, $28, $29, $20, $7B, $20, $72, $65, $74, $75, $72, $6E, $20, $42
    Data.b $55, $49, $4C, $44, $45, $52, $5F, $56, $45, $52, $53, $49, $4F, $4E, $3B, $20, $7D, $2C, $0D, $0A
    Data.b $20, $20, $20, $20, $63, $61, $63, $68, $65, $56, $65, $72, $73, $69, $6F, $6E, $28, $29, $20, $7B
    Data.b $20, $72, $65, $74, $75, $72, $6E, $20, $73, $74, $61, $74, $65, $2E, $63, $61, $63, $68, $65, $56
    Data.b $65, $72, $73, $69, $6F, $6E, $3B, $20, $7D, $2C, $0D, $0A, $20, $20, $20, $20, $65, $72, $72, $6F
    Data.b $72, $43, $6F, $64, $65, $28, $29, $20, $7B, $20, $72, $65, $74, $75, $72, $6E, $20, $73, $74, $61
    Data.b $74, $65, $2E, $6C, $61, $73, $74, $45, $72, $72, $6F, $72, $2E, $63, $6F, $64, $65, $3B, $20, $7D
    Data.b $2C, $0D, $0A, $20, $20, $20, $20, $65, $72, $72, $6F, $72, $54, $65, $78, $74, $28, $29, $20, $7B
    Data.b $20, $72, $65, $74, $75, $72, $6E, $20, $73, $74, $61, $74, $65, $2E, $6C, $61, $73, $74, $45, $72
    Data.b $72, $6F, $72, $2E, $6D, $65, $73, $73, $61, $67, $65, $3B, $20, $7D, $0D, $0A, $20, $20, $7D, $3B
    Data.b $0D, $0A, $0D, $0A, $20, $20, $4F, $62, $6A, $65, $63, $74, $2E, $64, $65, $66, $69, $6E, $65, $50
    Data.b $72, $6F, $70, $65, $72, $74, $79, $28, $77, $69, $6E, $64, $6F, $77, $2C, $20, $27, $53, $70, $69
    Data.b $64, $65, $72, $42, $61, $73, $69, $63, $50, $57, $41, $42, $72, $69, $64, $67, $65, $27, $2C, $20
    Data.b $7B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $66, $69, $67, $75, $72, $61, $62, $6C, $65, $3A
    Data.b $20, $66, $61, $6C, $73, $65, $2C, $0D, $0A, $20, $20, $20, $20, $65, $6E, $75, $6D, $65, $72, $61
    Data.b $62, $6C, $65, $3A, $20, $66, $61, $6C, $73, $65, $2C, $0D, $0A, $20, $20, $20, $20, $77, $72, $69
    Data.b $74, $61, $62, $6C, $65, $3A, $20, $66, $61, $6C, $73, $65, $2C, $0D, $0A, $20, $20, $20, $20, $76
    Data.b $61, $6C, $75, $65, $3A, $20, $62, $72, $69, $64, $67, $65, $0D, $0A, $20, $20, $7D, $29, $3B, $0D
    Data.b $0A, $0D, $0A, $20, $20, $77, $69, $6E, $64, $6F, $77, $2E, $61, $64, $64, $45, $76, $65, $6E, $74
    Data.b $4C, $69, $73, $74, $65, $6E, $65, $72, $28, $27, $6F, $6E, $6C, $69, $6E, $65, $27, $2C, $20, $28
    Data.b $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $6F, $6E
    Data.b $6C, $69, $6E, $65, $20, $3D, $20, $74, $72, $75, $65, $3B, $0D, $0A, $20, $20, $20, $20, $64, $69
    Data.b $73, $70, $61, $74, $63, $68, $28, $27, $6F, $6E, $6C, $69, $6E, $65, $27, $2C, $20, $7B, $20, $64
    Data.b $61, $74, $61, $3A, $20, $31, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $7D, $29, $3B, $0D, $0A, $20
    Data.b $20, $77, $69, $6E, $64, $6F, $77, $2E, $61, $64, $64, $45, $76, $65, $6E, $74, $4C, $69, $73, $74
    Data.b $65, $6E, $65, $72, $28, $27, $6F, $66, $66, $6C, $69, $6E, $65, $27, $2C, $20, $28, $29, $20, $3D
    Data.b $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $6F, $6E, $6C, $69, $6E
    Data.b $65, $20, $3D, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $20, $20, $64, $69, $73, $70
    Data.b $61, $74, $63, $68, $28, $27, $6F, $66, $66, $6C, $69, $6E, $65, $27, $2C, $20, $7B, $20, $64, $61
    Data.b $74, $61, $3A, $20, $30, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20
    Data.b $77, $69, $6E, $64, $6F, $77, $2E, $61, $64, $64, $45, $76, $65, $6E, $74, $4C, $69, $73, $74, $65
    Data.b $6E, $65, $72, $28, $27, $62, $65, $66, $6F, $72, $65, $69, $6E, $73, $74, $61, $6C, $6C, $70, $72
    Data.b $6F, $6D, $70, $74, $27, $2C, $20, $65, $76, $65, $6E, $74, $20, $3D, $3E, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $65, $76, $65, $6E, $74, $2E, $70, $72, $65, $76, $65, $6E, $74, $44, $65, $66, $61
    Data.b $75, $6C, $74, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $73, $74, $61, $74
    Data.b $65, $2E, $69, $6E, $73, $74, $61, $6C, $6C, $50, $72, $6F, $6D, $70, $74, $29, $20, $72, $65, $74
    Data.b $75, $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $69, $6E, $73, $74
    Data.b $61, $6C, $6C, $50, $72, $6F, $6D, $70, $74, $20, $3D, $20, $65, $76, $65, $6E, $74, $3B, $0D, $0A
    Data.b $20, $20, $20, $20, $64, $69, $73, $70, $61, $74, $63, $68, $28, $27, $69, $6E, $73, $74, $61, $6C
    Data.b $6C, $41, $76, $61, $69, $6C, $61, $62, $6C, $65, $27, $2C, $20, $7B, $7D, $29, $3B, $0D, $0A, $20
    Data.b $20, $7D, $29, $3B, $0D, $0A, $20, $20, $77, $69, $6E, $64, $6F, $77, $2E, $61, $64, $64, $45, $76
    Data.b $65, $6E, $74, $4C, $69, $73, $74, $65, $6E, $65, $72, $28, $27, $61, $70, $70, $69, $6E, $73, $74
    Data.b $61, $6C, $6C, $65, $64, $27, $2C, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $73, $74, $61, $74, $65, $2E, $69, $6E, $73, $74, $61, $6C, $6C, $50, $72, $6F, $6D, $70, $74
    Data.b $20, $3D, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $64, $69, $73, $70, $61, $74
    Data.b $63, $68, $28, $27, $69, $6E, $73, $74, $61, $6C, $6C, $65, $64, $27, $2C, $20, $7B, $7D, $29, $3B
    Data.b $0D, $0A, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $69, $66, $20, $28, $27, $73, $65, $72, $76
    Data.b $69, $63, $65, $57, $6F, $72, $6B, $65, $72, $27, $20, $69, $6E, $20, $6E, $61, $76, $69, $67, $61
    Data.b $74, $6F, $72, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $6E, $61, $76, $69, $67, $61, $74, $6F
    Data.b $72, $2E, $73, $65, $72, $76, $69, $63, $65, $57, $6F, $72, $6B, $65, $72, $2E, $61, $64, $64, $45
    Data.b $76, $65, $6E, $74, $4C, $69, $73, $74, $65, $6E, $65, $72, $28, $27, $63, $6F, $6E, $74, $72, $6F
    Data.b $6C, $6C, $65, $72, $63, $68, $61, $6E, $67, $65, $27, $2C, $20, $28, $29, $20, $3D, $3E, $20, $7B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $21, $73, $74, $61, $74, $65, $2E, $61
    Data.b $70, $70, $6C, $79, $52, $65, $71, $75, $65, $73, $74, $65, $64, $29, $20, $72, $65, $74, $75, $72
    Data.b $6E, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $74, $61, $74, $65, $2E, $61, $70, $70, $6C
    Data.b $79, $52, $65, $71, $75, $65, $73, $74, $65, $64, $20, $3D, $20, $66, $61, $6C, $73, $65, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $76, $65, $72, $73, $69, $6F, $6E
    Data.b $20, $3D, $20, $73, $74, $61, $74, $65, $2E, $61, $70, $70, $6C, $79, $56, $65, $72, $73, $69, $6F
    Data.b $6E, $20, $7C, $7C, $20, $41, $50, $50, $5F, $56, $45, $52, $53, $49, $4F, $4E, $20, $7C, $7C, $20
    Data.b $27, $75, $70, $64, $61, $74, $65, $64, $27, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F
    Data.b $6E, $73, $74, $20, $6B, $65, $79, $20, $3D, $20, $27, $73, $70, $69, $64, $65, $72, $62, $61, $73
    Data.b $69, $63, $2D, $70, $77, $61, $2D, $75, $70, $64, $61, $74, $65, $64, $3A, $27, $20, $2B, $20, $6C
    Data.b $6F, $63, $61, $74, $69, $6F, $6E, $2E, $70, $61, $74, $68, $6E, $61, $6D, $65, $2E, $72, $65, $70
    Data.b $6C, $61, $63, $65, $28, $2F, $5B, $5E, $61, $2D, $7A, $30, $2D, $39, $5D, $2F, $67, $69, $2C, $20
    Data.b $27, $5F, $27, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $74, $72, $79, $20, $7B, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $73, $65, $73, $73, $69, $6F, $6E, $53, $74, $6F, $72, $61
    Data.b $67, $65, $2E, $73, $65, $74, $49, $74, $65, $6D, $28, $6B, $65, $79, $2C, $20, $76, $65, $72, $73
    Data.b $69, $6F, $6E, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $20, $63, $61, $74, $63, $68
    Data.b $20, $28, $5F, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $2F, $2F, $20, $52
    Data.b $65, $6C, $6F, $61, $64, $20, $73, $74, $69, $6C, $6C, $20, $61, $70, $70, $6C, $69, $65, $73, $3B
    Data.b $20, $74, $68, $65, $20, $73, $75, $63, $63, $65, $73, $73, $20, $65, $76, $65, $6E, $74, $20, $6D
    Data.b $61, $79, $20, $6E, $6F, $74, $20, $73, $75, $72, $76, $69, $76, $65, $20, $73, $74, $6F, $72, $61
    Data.b $67, $65, $20, $72, $65, $73, $74, $72, $69, $63, $74, $69, $6F, $6E, $73, $2E, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $20, $20, $77, $69, $6E, $64, $6F, $77, $2E
    Data.b $73, $65, $74, $54, $69, $6D, $65, $6F, $75, $74, $28, $28, $29, $20, $3D, $3E, $20, $6C, $6F, $63
    Data.b $61, $74, $69, $6F, $6E, $2E, $72, $65, $6C, $6F, $61, $64, $28, $29, $2C, $20, $30, $29, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20, $77
    Data.b $69, $6E, $64, $6F, $77, $2E, $61, $64, $64, $45, $76, $65, $6E, $74, $4C, $69, $73, $74, $65, $6E
    Data.b $65, $72, $28, $27, $6C, $6F, $61, $64, $27, $2C, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A
    Data.b $20, $20, $20, $20, $65, $6E, $73, $75, $72, $65, $52, $65, $67, $69, $73, $74, $72, $61, $74, $69
    Data.b $6F, $6E, $28, $29, $2E, $63, $61, $74, $63, $68, $28, $28, $29, $20, $3D, $3E, $20, $63, $6F, $6E
    Data.b $73, $6F, $6C, $65, $2E, $65, $72, $72, $6F, $72, $28, $27, $50, $57, $41, $3A, $20, $73, $65, $72
    Data.b $76, $69, $63, $65, $20, $77, $6F, $72, $6B, $65, $72, $20, $72, $65, $67, $69, $73, $74, $72, $61
    Data.b $74, $69, $6F, $6E, $20, $66, $61, $69, $6C, $65, $64, $2E, $27, $29, $29, $3B, $0D, $0A, $20, $20
    Data.b $7D, $2C, $20, $7B, $20, $6F, $6E, $63, $65, $3A, $20, $74, $72, $75, $65, $20, $7D, $29, $3B, $0D
    Data.b $0A, $20, $20, $69, $66, $20, $28, $64, $6F, $63, $75, $6D, $65, $6E, $74, $2E, $72, $65, $61, $64
    Data.b $79, $53, $74, $61, $74, $65, $20, $3D, $3D, $3D, $20, $27, $63, $6F, $6D, $70, $6C, $65, $74, $65
    Data.b $27, $29, $20, $65, $6E, $73, $75, $72, $65, $52, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F
    Data.b $6E, $28, $29, $2E, $63, $61, $74, $63, $68, $28, $28, $29, $20, $3D, $3E, $20, $63, $6F, $6E, $73
    Data.b $6F, $6C, $65, $2E, $65, $72, $72, $6F, $72, $28, $27, $50, $57, $41, $3A, $20, $73, $65, $72, $76
    Data.b $69, $63, $65, $20, $77, $6F, $72, $6B, $65, $72, $20, $72, $65, $67, $69, $73, $74, $72, $61, $74
    Data.b $69, $6F, $6E, $20, $66, $61, $69, $6C, $65, $64, $2E, $27, $29, $29, $3B, $0D, $0A, $7D, $29, $28
    Data.b $29, $3B, $0D, $0A
    RegisterEnd:
    ; phase1-worker.js SHA-256: 02832a7ad3149a1ed9649228cff5b6b0449b9a3cf1ac629015131d8057b8bff6
    WorkerStart:
    Data.b $2F, $2A, $20, $53, $70, $69, $64, $65, $72, $42, $61, $73, $69, $63, $20, $50, $57, $41, $20, $54
    Data.b $6F, $6F, $6C, $6B, $69, $74, $20, $72, $65, $6C, $65, $61, $73, $65, $20, $31, $2E, $30, $2E, $30
    Data.b $20, $2A, $2F, $0D, $0A, $2F, $2F, $20, $73, $77, $2E, $6A, $73, $0D, $0A, $2F, $2F, $20, $43, $6F
    Data.b $70, $79, $72, $69, $67, $68, $74, $20, $28, $63, $29, $20, $32, $30, $32, $36, $20, $54, $68, $6F
    Data.b $72, $73, $74, $65, $6E, $20, $48, $6F, $65, $70, $70, $6E, $65, $72, $0D, $0A, $2F, $2F, $20, $53
    Data.b $70, $69, $64, $65, $72, $42, $61, $73, $69, $63, $20, $4D, $6F, $64, $75, $6C, $65, $20, $4C, $69
    Data.b $63, $65, $6E, $73, $65, $20, $28, $53, $42, $4D, $4C, $29, $20, $31, $2E, $30, $0D, $0A, $2F, $2F
    Data.b $20, $53, $50, $44, $58, $2D, $4C, $69, $63, $65, $6E, $73, $65, $2D, $49, $64, $65, $6E, $74, $69
    Data.b $66, $69, $65, $72, $3A, $20, $4C, $69, $63, $65, $6E, $73, $65, $52, $65, $66, $2D, $53, $42, $4D
    Data.b $4C, $2D, $31, $2E, $30, $0D, $0A, $2F, $2F, $20, $43, $6F, $6D, $6D, $65, $72, $63, $69, $61, $6C
    Data.b $20, $61, $6E, $64, $20, $6E, $6F, $6E, $2D, $63, $6F, $6D, $6D, $65, $72, $63, $69, $61, $6C, $20
    Data.b $75, $73, $65, $20, $70, $65, $72, $6D, $69, $74, $74, $65, $64, $3B, $20, $73, $74, $61, $6E, $64
    Data.b $61, $6C, $6F, $6E, $65, $20, $72, $65, $73, $61, $6C, $65, $20, $70, $72, $6F, $68, $69, $62, $69
    Data.b $74, $65, $64, $2E, $0D, $0A, $2F, $2F, $20, $53, $65, $65, $20, $4C, $49, $43, $45, $4E, $53, $45
    Data.b $20, $66, $6F, $72, $20, $66, $75, $6C, $6C, $20, $74, $65, $72, $6D, $73, $2E, $20, $43, $6F, $6E
    Data.b $74, $61, $63, $74, $3A, $20, $54, $68, $6F, $72, $73, $74, $65, $6E, $2E, $48, $6F, $65, $70, $70
    Data.b $6E, $65, $72, $40, $6D, $61, $69, $6C, $62, $6F, $78, $2E, $6F, $72, $67, $0D, $0A, $0D, $0A, $63
    Data.b $6F, $6E, $73, $74, $20, $56, $45, $52, $53, $49, $4F, $4E, $20, $3D, $20, $5F, $5F, $56, $45, $52
    Data.b $53, $49, $4F, $4E, $5F, $5F, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $41, $50, $50, $5F, $56
    Data.b $45, $52, $53, $49, $4F, $4E, $20, $3D, $20, $5F, $5F, $41, $50, $50, $5F, $56, $45, $52, $53, $49
    Data.b $4F, $4E, $5F, $5F, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $46, $49, $4C, $45, $53, $20, $3D
    Data.b $20, $5F, $5F, $46, $49, $4C, $45, $53, $5F, $5F, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $45
    Data.b $58, $43, $4C, $55, $44, $45, $44, $20, $3D, $20, $5F, $5F, $45, $58, $43, $4C, $55, $44, $45, $44
    Data.b $5F, $5F, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43
    Data.b $41, $43, $48, $45, $5F, $45, $4E, $41, $42, $4C, $45, $44, $20, $3D, $20, $5F, $5F, $52, $55, $4E
    Data.b $54, $49, $4D, $45, $5F, $43, $41, $43, $48, $45, $5F, $45, $4E, $41, $42, $4C, $45, $44, $5F, $5F
    Data.b $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43, $41, $43
    Data.b $48, $45, $5F, $4D, $41, $58, $5F, $45, $4E, $54, $52, $49, $45, $53, $20, $3D, $20, $5F, $5F, $52
    Data.b $55, $4E, $54, $49, $4D, $45, $5F, $43, $41, $43, $48, $45, $5F, $4D, $41, $58, $5F, $45, $4E, $54
    Data.b $52, $49, $45, $53, $5F, $5F, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $52, $55, $4E, $54, $49
    Data.b $4D, $45, $5F, $43, $41, $43, $48, $45, $5F, $4D, $41, $58, $5F, $42, $59, $54, $45, $53, $20, $3D
    Data.b $20, $5F, $5F, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43, $41, $43, $48, $45, $5F, $4D, $41, $58
    Data.b $5F, $42, $59, $54, $45, $53, $5F, $5F, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $52, $55, $4E
    Data.b $54, $49, $4D, $45, $5F, $43, $41, $43, $48, $45, $5F, $41, $4C, $4C, $4F, $57, $4C, $49, $53, $54
    Data.b $20, $3D, $20, $5F, $5F, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43, $41, $43, $48, $45, $5F, $41
    Data.b $4C, $4C, $4F, $57, $4C, $49, $53, $54, $5F, $5F, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $4E
    Data.b $41, $56, $49, $47, $41, $54, $49, $4F, $4E, $5F, $46, $41, $4C, $4C, $42, $41, $43, $4B, $20, $3D
    Data.b $20, $5F, $5F, $4E, $41, $56, $49, $47, $41, $54, $49, $4F, $4E, $5F, $46, $41, $4C, $4C, $42, $41
    Data.b $43, $4B, $5F, $5F, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $73, $63, $6F, $70, $65, $20, $3D
    Data.b $20, $73, $65, $6C, $66, $2E, $72, $65, $67, $69, $73, $74, $72, $61, $74, $69, $6F, $6E, $2E, $73
    Data.b $63, $6F, $70, $65, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $73, $63, $6F, $70, $65, $55, $72
    Data.b $6C, $20, $3D, $20, $6E, $65, $77, $20, $55, $52, $4C, $28, $73, $63, $6F, $70, $65, $29, $3B, $0D
    Data.b $0A, $63, $6F, $6E, $73, $74, $20, $63, $61, $63, $68, $65, $50, $72, $65, $66, $69, $78, $20, $3D
    Data.b $20, $27, $73, $70, $69, $64, $65, $72, $62, $61, $73, $69, $63, $2D, $70, $77, $61, $3A, $27, $20
    Data.b $2B, $20, $73, $63, $6F, $70, $65, $20, $2B, $20, $27, $3A, $27, $3B, $0D, $0A, $63, $6F, $6E, $73
    Data.b $74, $20, $63, $61, $63, $68, $65, $4E, $61, $6D, $65, $20, $3D, $20, $63, $61, $63, $68, $65, $50
    Data.b $72, $65, $66, $69, $78, $20, $2B, $20, $56, $45, $52, $53, $49, $4F, $4E, $3B, $0D, $0A, $63, $6F
    Data.b $6E, $73, $74, $20, $72, $75, $6E, $74, $69, $6D, $65, $43, $61, $63, $68, $65, $4E, $61, $6D, $65
    Data.b $20, $3D, $20, $63, $61, $63, $68, $65, $4E, $61, $6D, $65, $20, $2B, $20, $27, $3A, $72, $75, $6E
    Data.b $74, $69, $6D, $65, $27, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $65, $6E, $74, $72, $79, $55
    Data.b $72, $6C, $20, $3D, $20, $6E, $65, $77, $20, $55, $52, $4C, $28, $46, $49, $4C, $45, $53, $5B, $30
    Data.b $5D, $2C, $20, $73, $63, $6F, $70, $65, $29, $2E, $68, $72, $65, $66, $3B, $0D, $0A, $63, $6F, $6E
    Data.b $73, $74, $20, $61, $6C, $6C, $6F, $77, $65, $64, $20, $3D, $20, $6E, $65, $77, $20, $53, $65, $74
    Data.b $28, $46, $49, $4C, $45, $53, $2E, $6D, $61, $70, $28, $70, $61, $74, $68, $20, $3D, $3E, $20, $6E
    Data.b $65, $77, $20, $55, $52, $4C, $28, $70, $61, $74, $68, $2C, $20, $73, $63, $6F, $70, $65, $29, $2E
    Data.b $68, $72, $65, $66, $29, $29, $3B, $0D, $0A, $63, $6F, $6E, $73, $74, $20, $65, $78, $63, $6C, $75
    Data.b $64, $65, $64, $20, $3D, $20, $45, $58, $43, $4C, $55, $44, $45, $44, $2E, $6D, $61, $70, $28, $70
    Data.b $61, $74, $68, $20, $3D, $3E, $20, $6E, $65, $77, $20, $55, $52, $4C, $28, $70, $61, $74, $68, $2C
    Data.b $20, $73, $63, $6F, $70, $65, $29, $2E, $68, $72, $65, $66, $29, $3B, $0D, $0A, $63, $6F, $6E, $73
    Data.b $74, $20, $72, $75, $6E, $74, $69, $6D, $65, $41, $6C, $6C, $6F, $77, $6C, $69, $73, $74, $20, $3D
    Data.b $20, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43, $41, $43, $48, $45, $5F, $41, $4C, $4C, $4F, $57
    Data.b $4C, $49, $53, $54, $2E, $6D, $61, $70, $28, $70, $61, $74, $68, $20, $3D, $3E, $20, $6E, $65, $77
    Data.b $20, $55, $52, $4C, $28, $70, $61, $74, $68, $2C, $20, $73, $63, $6F, $70, $65, $29, $2E, $68, $72
    Data.b $65, $66, $29, $3B, $0D, $0A, $6C, $65, $74, $20, $72, $75, $6E, $74, $69, $6D, $65, $51, $75, $65
    Data.b $75, $65, $20, $3D, $20, $50, $72, $6F, $6D, $69, $73, $65, $2E, $72, $65, $73, $6F, $6C, $76, $65
    Data.b $28, $29, $3B, $0D, $0A, $0D, $0A, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $69, $73, $57, $69
    Data.b $74, $68, $69, $6E, $53, $63, $6F, $70, $65, $28, $75, $72, $6C, $29, $20, $7B, $0D, $0A, $20, $20
    Data.b $72, $65, $74, $75, $72, $6E, $20, $75, $72, $6C, $2E, $6F, $72, $69, $67, $69, $6E, $20, $3D, $3D
    Data.b $3D, $20, $73, $63, $6F, $70, $65, $55, $72, $6C, $2E, $6F, $72, $69, $67, $69, $6E, $20, $26, $26
    Data.b $20, $75, $72, $6C, $2E, $68, $72, $65, $66, $2E, $73, $74, $61, $72, $74, $73, $57, $69, $74, $68
    Data.b $28, $73, $63, $6F, $70, $65, $55, $72, $6C, $2E, $68, $72, $65, $66, $29, $3B, $0D, $0A, $7D, $0D
    Data.b $0A, $0D, $0A, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20, $69, $73, $45, $78, $63, $6C, $75, $64
    Data.b $65, $64, $28, $75, $72, $6C, $29, $20, $7B, $0D, $0A, $20, $20, $63, $6F, $6E, $73, $74, $20, $68
    Data.b $72, $65, $66, $20, $3D, $20, $75, $72, $6C, $2E, $68, $72, $65, $66, $3B, $0D, $0A, $20, $20, $72
    Data.b $65, $74, $75, $72, $6E, $20, $65, $78, $63, $6C, $75, $64, $65, $64, $2E, $73, $6F, $6D, $65, $28
    Data.b $70, $61, $74, $68, $20, $3D, $3E, $20, $68, $72, $65, $66, $20, $3D, $3D, $3D, $20, $70, $61, $74
    Data.b $68, $20, $7C, $7C, $20, $28, $70, $61, $74, $68, $2E, $65, $6E, $64, $73, $57, $69, $74, $68, $28
    Data.b $27, $2F, $27, $29, $20, $26, $26, $20, $68, $72, $65, $66, $2E, $73, $74, $61, $72, $74, $73, $57
    Data.b $69, $74, $68, $28, $70, $61, $74, $68, $29, $29, $29, $3B, $0D, $0A, $7D, $0D, $0A, $0D, $0A, $66
    Data.b $75, $6E, $63, $74, $69, $6F, $6E, $20, $69, $73, $52, $75, $6E, $74, $69, $6D, $65, $41, $6C, $6C
    Data.b $6F, $77, $65, $64, $28, $75, $72, $6C, $29, $20, $7B, $0D, $0A, $20, $20, $72, $65, $74, $75, $72
    Data.b $6E, $20, $72, $75, $6E, $74, $69, $6D, $65, $41, $6C, $6C, $6F, $77, $6C, $69, $73, $74, $2E, $73
    Data.b $6F, $6D, $65, $28, $70, $61, $74, $68, $20, $3D, $3E, $20, $75, $72, $6C, $2E, $68, $72, $65, $66
    Data.b $20, $3D, $3D, $3D, $20, $70, $61, $74, $68, $20, $7C, $7C, $20, $28, $70, $61, $74, $68, $2E, $65
    Data.b $6E, $64, $73, $57, $69, $74, $68, $28, $27, $2F, $27, $29, $20, $26, $26, $20, $75, $72, $6C, $2E
    Data.b $68, $72, $65, $66, $2E, $73, $74, $61, $72, $74, $73, $57, $69, $74, $68, $28, $70, $61, $74, $68
    Data.b $29, $29, $29, $3B, $0D, $0A, $7D, $0D, $0A, $0D, $0A, $66, $75, $6E, $63, $74, $69, $6F, $6E, $20
    Data.b $69, $73, $50, $75, $62, $6C, $69, $63, $52, $65, $73, $70, $6F, $6E, $73, $65, $28, $72, $65, $73
    Data.b $70, $6F, $6E, $73, $65, $29, $20, $7B, $0D, $0A, $20, $20, $69, $66, $20, $28, $21, $72, $65, $73
    Data.b $70, $6F, $6E, $73, $65, $2E, $6F, $6B, $20, $7C, $7C, $20, $72, $65, $73, $70, $6F, $6E, $73, $65
    Data.b $2E, $73, $74, $61, $74, $75, $73, $20, $21, $3D, $3D, $20, $32, $30, $30, $20, $7C, $7C, $20, $72
    Data.b $65, $73, $70, $6F, $6E, $73, $65, $2E, $74, $79, $70, $65, $20, $21, $3D, $3D, $20, $27, $62, $61
    Data.b $73, $69, $63, $27, $29, $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D
    Data.b $0A, $20, $20, $63, $6F, $6E, $73, $74, $20, $63, $61, $63, $68, $65, $43, $6F, $6E, $74, $72, $6F
    Data.b $6C, $20, $3D, $20, $72, $65, $73, $70, $6F, $6E, $73, $65, $2E, $68, $65, $61, $64, $65, $72, $73
    Data.b $2E, $67, $65, $74, $28, $27, $43, $61, $63, $68, $65, $2D, $43, $6F, $6E, $74, $72, $6F, $6C, $27
    Data.b $29, $20, $7C, $7C, $20, $27, $27, $3B, $0D, $0A, $20, $20, $69, $66, $20, $28, $21, $2F, $5C, $62
    Data.b $70, $75, $62, $6C, $69, $63, $5C, $62, $2F, $69, $2E, $74, $65, $73, $74, $28, $63, $61, $63, $68
    Data.b $65, $43, $6F, $6E, $74, $72, $6F, $6C, $29, $20, $7C, $7C, $20, $2F, $5C, $62, $28, $70, $72, $69
    Data.b $76, $61, $74, $65, $7C, $6E, $6F, $2D, $73, $74, $6F, $72, $65, $7C, $6E, $6F, $2D, $63, $61, $63
    Data.b $68, $65, $29, $5C, $62, $2F, $69, $2E, $74, $65, $73, $74, $28, $63, $61, $63, $68, $65, $43, $6F
    Data.b $6E, $74, $72, $6F, $6C, $29, $29, $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65
    Data.b $3B, $0D, $0A, $20, $20, $69, $66, $20, $28, $72, $65, $73, $70, $6F, $6E, $73, $65, $2E, $68, $65
    Data.b $61, $64, $65, $72, $73, $2E, $68, $61, $73, $28, $27, $56, $61, $72, $79, $27, $29, $29, $20, $72
    Data.b $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $63, $6F, $6E, $73
    Data.b $74, $20, $63, $6F, $6E, $74, $65, $6E, $74, $4C, $65, $6E, $67, $74, $68, $20, $3D, $20, $72, $65
    Data.b $73, $70, $6F, $6E, $73, $65, $2E, $68, $65, $61, $64, $65, $72, $73, $2E, $67, $65, $74, $28, $27
    Data.b $43, $6F, $6E, $74, $65, $6E, $74, $2D, $4C, $65, $6E, $67, $74, $68, $27, $29, $3B, $0D, $0A, $20
    Data.b $20, $69, $66, $20, $28, $63, $6F, $6E, $74, $65, $6E, $74, $4C, $65, $6E, $67, $74, $68, $20, $3D
    Data.b $3D, $3D, $20, $6E, $75, $6C, $6C, $20, $7C, $7C, $20, $21, $2F, $5E, $5C, $64, $2B, $24, $2F, $2E
    Data.b $74, $65, $73, $74, $28, $63, $6F, $6E, $74, $65, $6E, $74, $4C, $65, $6E, $67, $74, $68, $29, $29
    Data.b $20, $72, $65, $74, $75, $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $63, $6F
    Data.b $6E, $73, $74, $20, $73, $69, $7A, $65, $20, $3D, $20, $4E, $75, $6D, $62, $65, $72, $28, $63, $6F
    Data.b $6E, $74, $65, $6E, $74, $4C, $65, $6E, $67, $74, $68, $29, $3B, $0D, $0A, $20, $20, $69, $66, $20
    Data.b $28, $21, $4E, $75, $6D, $62, $65, $72, $2E, $69, $73, $53, $61, $66, $65, $49, $6E, $74, $65, $67
    Data.b $65, $72, $28, $73, $69, $7A, $65, $29, $20, $7C, $7C, $20, $73, $69, $7A, $65, $20, $3C, $20, $30
    Data.b $20, $7C, $7C, $20, $73, $69, $7A, $65, $20, $3E, $20, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43
    Data.b $41, $43, $48, $45, $5F, $4D, $41, $58, $5F, $42, $59, $54, $45, $53, $29, $20, $72, $65, $74, $75
    Data.b $72, $6E, $20, $66, $61, $6C, $73, $65, $3B, $0D, $0A, $20, $20, $72, $65, $74, $75, $72, $6E, $20
    Data.b $74, $72, $75, $65, $3B, $0D, $0A, $7D, $0D, $0A, $0D, $0A, $66, $75, $6E, $63, $74, $69, $6F, $6E
    Data.b $20, $73, $74, $6F, $72, $65, $52, $75, $6E, $74, $69, $6D, $65, $52, $65, $73, $70, $6F, $6E, $73
    Data.b $65, $28, $63, $61, $63, $68, $65, $2C, $20, $75, $72, $6C, $2C, $20, $72, $65, $73, $70, $6F, $6E
    Data.b $73, $65, $29, $20, $7B, $0D, $0A, $20, $20, $63, $6F, $6E, $73, $74, $20, $6E, $65, $78, $74, $20
    Data.b $3D, $20, $72, $75, $6E, $74, $69, $6D, $65, $51, $75, $65, $75, $65, $2E, $74, $68, $65, $6E, $28
    Data.b $61, $73, $79, $6E, $63, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $61
    Data.b $77, $61, $69, $74, $20, $63, $61, $63, $68, $65, $2E, $70, $75, $74, $28, $75, $72, $6C, $2C, $20
    Data.b $72, $65, $73, $70, $6F, $6E, $73, $65, $29, $3B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73
    Data.b $74, $20, $6B, $65, $79, $73, $20, $3D, $20, $61, $77, $61, $69, $74, $20, $63, $61, $63, $68, $65
    Data.b $2E, $6B, $65, $79, $73, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20
    Data.b $73, $69, $7A, $65, $73, $20, $3D, $20, $5B, $5D, $3B, $0D, $0A, $20, $20, $20, $20, $6C, $65, $74
    Data.b $20, $74, $6F, $74, $61, $6C, $42, $79, $74, $65, $73, $20, $3D, $20, $30, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $66, $6F, $72, $20, $28, $63, $6F, $6E, $73, $74, $20, $6B, $65, $79, $20, $6F, $66, $20
    Data.b $6B, $65, $79, $73, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74
    Data.b $20, $63, $61, $63, $68, $65, $64, $52, $65, $73, $70, $6F, $6E, $73, $65, $20, $3D, $20, $61, $77
    Data.b $61, $69, $74, $20, $63, $61, $63, $68, $65, $2E, $6D, $61, $74, $63, $68, $28, $6B, $65, $79, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $73, $69, $7A, $65, $20
    Data.b $3D, $20, $63, $61, $63, $68, $65, $64, $52, $65, $73, $70, $6F, $6E, $73, $65, $20, $3F, $20, $4E
    Data.b $75, $6D, $62, $65, $72, $28, $63, $61, $63, $68, $65, $64, $52, $65, $73, $70, $6F, $6E, $73, $65
    Data.b $2E, $68, $65, $61, $64, $65, $72, $73, $2E, $67, $65, $74, $28, $27, $43, $6F, $6E, $74, $65, $6E
    Data.b $74, $2D, $4C, $65, $6E, $67, $74, $68, $27, $29, $29, $20, $7C, $7C, $20, $30, $20, $3A, $20, $30
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $73, $69, $7A, $65, $73, $2E, $70, $75, $73, $68, $28
    Data.b $73, $69, $7A, $65, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $74, $6F, $74, $61, $6C, $42
    Data.b $79, $74, $65, $73, $20, $2B, $3D, $20, $73, $69, $7A, $65, $3B, $0D, $0A, $20, $20, $20, $20, $7D
    Data.b $0D, $0A, $20, $20, $20, $20, $77, $68, $69, $6C, $65, $20, $28, $6B, $65, $79, $73, $2E, $6C, $65
    Data.b $6E, $67, $74, $68, $20, $3E, $20, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43, $41, $43, $48, $45
    Data.b $5F, $4D, $41, $58, $5F, $45, $4E, $54, $52, $49, $45, $53, $20, $7C, $7C, $20, $74, $6F, $74, $61
    Data.b $6C, $42, $79, $74, $65, $73, $20, $3E, $20, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43, $41, $43
    Data.b $48, $45, $5F, $4D, $41, $58, $5F, $42, $59, $54, $45, $53, $29, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $73, $69, $7A, $65, $20, $3D, $20, $73, $69, $7A, $65
    Data.b $73, $2E, $73, $68, $69, $66, $74, $28, $29, $20, $7C, $7C, $20, $30, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $61, $77, $61, $69, $74, $20, $63, $61, $63, $68, $65, $2E, $64, $65, $6C, $65, $74
    Data.b $65, $28, $6B, $65, $79, $73, $2E, $73, $68, $69, $66, $74, $28, $29, $29, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $74, $6F, $74, $61, $6C, $42, $79, $74, $65, $73, $20, $2D, $3D, $20, $73, $69
    Data.b $7A, $65, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $7D, $29, $3B, $0D, $0A, $20
    Data.b $20, $72, $75, $6E, $74, $69, $6D, $65, $51, $75, $65, $75, $65, $20, $3D, $20, $6E, $65, $78, $74
    Data.b $2E, $63, $61, $74, $63, $68, $28, $65, $72, $72, $6F, $72, $20, $3D, $3E, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $63, $6F, $6E, $73, $6F, $6C, $65, $2E, $65, $72, $72, $6F, $72, $28, $27, $50, $57
    Data.b $41, $3A, $20, $72, $75, $6E, $74, $69, $6D, $65, $20, $63, $61, $63, $68, $65, $20, $77, $72, $69
    Data.b $74, $65, $20, $66, $61, $69, $6C, $65, $64, $3A, $27, $2C, $20, $65, $72, $72, $6F, $72, $29, $3B
    Data.b $0D, $0A, $20, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $72, $75
    Data.b $6E, $74, $69, $6D, $65, $51, $75, $65, $75, $65, $3B, $0D, $0A, $7D, $0D, $0A, $0D, $0A, $73, $65
    Data.b $6C, $66, $2E, $61, $64, $64, $45, $76, $65, $6E, $74, $4C, $69, $73, $74, $65, $6E, $65, $72, $28
    Data.b $27, $69, $6E, $73, $74, $61, $6C, $6C, $27, $2C, $20, $65, $76, $65, $6E, $74, $20, $3D, $3E, $20
    Data.b $7B, $0D, $0A, $20, $20, $65, $76, $65, $6E, $74, $2E, $77, $61, $69, $74, $55, $6E, $74, $69, $6C
    Data.b $28, $28, $61, $73, $79, $6E, $63, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $63, $6F, $6E, $73, $74, $20, $63, $61, $63, $68, $65, $20, $3D, $20, $61, $77, $61, $69, $74
    Data.b $20, $63, $61, $63, $68, $65, $73, $2E, $6F, $70, $65, $6E, $28, $63, $61, $63, $68, $65, $4E, $61
    Data.b $6D, $65, $29, $3B, $0D, $0A, $20, $20, $20, $20, $74, $72, $79, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $61, $77, $61, $69, $74, $20, $63, $61, $63, $68, $65, $2E, $61, $64, $64, $41, $6C
    Data.b $6C, $28, $46, $49, $4C, $45, $53, $2E, $6D, $61, $70, $28, $70, $61, $74, $68, $20, $3D, $3E, $20
    Data.b $6E, $65, $77, $20, $52, $65, $71, $75, $65, $73, $74, $28, $6E, $65, $77, $20, $55, $52, $4C, $28
    Data.b $70, $61, $74, $68, $2C, $20, $73, $63, $6F, $70, $65, $29, $2C, $20, $7B, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $63, $61, $63, $68, $65, $3A, $20, $27, $72, $65, $6C, $6F, $61, $64, $27
    Data.b $2C, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $72, $65, $64, $65, $6E, $74, $69, $61
    Data.b $6C, $73, $3A, $20, $27, $6F, $6D, $69, $74, $27, $2C, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $72, $65, $64, $69, $72, $65, $63, $74, $3A, $20, $27, $65, $72, $72, $6F, $72, $27, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $7D, $29, $29, $29, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $20, $63
    Data.b $61, $74, $63, $68, $20, $28, $65, $72, $72, $6F, $72, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $61, $77, $61, $69, $74, $20, $63, $61, $63, $68, $65, $73, $2E, $64, $65, $6C, $65, $74
    Data.b $65, $28, $63, $61, $63, $68, $65, $4E, $61, $6D, $65, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $74, $68, $72, $6F, $77, $20, $65, $72, $72, $6F, $72, $3B, $0D, $0A, $20, $20, $20, $20, $7D
    Data.b $0D, $0A, $20, $20, $7D, $29, $28, $29, $29, $3B, $0D, $0A, $7D, $29, $3B, $0D, $0A, $0D, $0A, $73
    Data.b $65, $6C, $66, $2E, $61, $64, $64, $45, $76, $65, $6E, $74, $4C, $69, $73, $74, $65, $6E, $65, $72
    Data.b $28, $27, $61, $63, $74, $69, $76, $61, $74, $65, $27, $2C, $20, $65, $76, $65, $6E, $74, $20, $3D
    Data.b $3E, $20, $7B, $0D, $0A, $20, $20, $65, $76, $65, $6E, $74, $2E, $77, $61, $69, $74, $55, $6E, $74
    Data.b $69, $6C, $28, $28, $61, $73, $79, $6E, $63, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $6E, $61, $6D, $65, $73, $20, $3D, $20, $61, $77, $61
    Data.b $69, $74, $20, $63, $61, $63, $68, $65, $73, $2E, $6B, $65, $79, $73, $28, $29, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $61, $77, $61, $69, $74, $20, $50, $72, $6F, $6D, $69, $73, $65, $2E, $61, $6C, $6C
    Data.b $28, $6E, $61, $6D, $65, $73, $0D, $0A, $20, $20, $20, $20, $20, $20, $2E, $66, $69, $6C, $74, $65
    Data.b $72, $28, $6E, $61, $6D, $65, $20, $3D, $3E, $20, $6E, $61, $6D, $65, $2E, $73, $74, $61, $72, $74
    Data.b $73, $57, $69, $74, $68, $28, $63, $61, $63, $68, $65, $50, $72, $65, $66, $69, $78, $29, $20, $26
    Data.b $26, $20, $6E, $61, $6D, $65, $20, $21, $3D, $3D, $20, $63, $61, $63, $68, $65, $4E, $61, $6D, $65
    Data.b $20, $26, $26, $20, $6E, $61, $6D, $65, $20, $21, $3D, $3D, $20, $72, $75, $6E, $74, $69, $6D, $65
    Data.b $43, $61, $63, $68, $65, $4E, $61, $6D, $65, $29, $0D, $0A, $20, $20, $20, $20, $20, $20, $2E, $6D
    Data.b $61, $70, $28, $6E, $61, $6D, $65, $20, $3D, $3E, $20, $63, $61, $63, $68, $65, $73, $2E, $64, $65
    Data.b $6C, $65, $74, $65, $28, $6E, $61, $6D, $65, $29, $29, $29, $3B, $0D, $0A, $20, $20, $20, $20, $61
    Data.b $77, $61, $69, $74, $20, $73, $65, $6C, $66, $2E, $63, $6C, $69, $65, $6E, $74, $73, $2E, $63, $6C
    Data.b $61, $69, $6D, $28, $29, $3B, $0D, $0A, $20, $20, $7D, $29, $28, $29, $29, $3B, $0D, $0A, $7D, $29
    Data.b $3B, $0D, $0A, $0D, $0A, $73, $65, $6C, $66, $2E, $61, $64, $64, $45, $76, $65, $6E, $74, $4C, $69
    Data.b $73, $74, $65, $6E, $65, $72, $28, $27, $6D, $65, $73, $73, $61, $67, $65, $27, $2C, $20, $65, $76
    Data.b $65, $6E, $74, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $63, $6F, $6E, $73, $74, $20, $70, $6F
    Data.b $72, $74, $20, $3D, $20, $65, $76, $65, $6E, $74, $2E, $70, $6F, $72, $74, $73, $20, $26, $26, $20
    Data.b $65, $76, $65, $6E, $74, $2E, $70, $6F, $72, $74, $73, $5B, $30, $5D, $3B, $0D, $0A, $20, $20, $69
    Data.b $66, $20, $28, $21, $70, $6F, $72, $74, $20, $7C, $7C, $20, $21, $65, $76, $65, $6E, $74, $2E, $64
    Data.b $61, $74, $61, $20, $7C, $7C, $20, $74, $79, $70, $65, $6F, $66, $20, $65, $76, $65, $6E, $74, $2E
    Data.b $64, $61, $74, $61, $2E, $74, $79, $70, $65, $20, $21, $3D, $3D, $20, $27, $73, $74, $72, $69, $6E
    Data.b $67, $27, $29, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $69, $66, $20, $28, $65
    Data.b $76, $65, $6E, $74, $2E, $64, $61, $74, $61, $2E, $74, $79, $70, $65, $20, $3D, $3D, $3D, $20, $27
    Data.b $53, $42, $5F, $50, $57, $41, $5F, $53, $54, $41, $54, $55, $53, $27, $29, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $65, $76, $65, $6E, $74, $2E, $77, $61, $69, $74, $55, $6E, $74, $69, $6C, $28, $28
    Data.b $61, $73, $79, $6E, $63, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20
    Data.b $20, $74, $72, $79, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73
    Data.b $74, $20, $6E, $61, $6D, $65, $73, $20, $3D, $20, $61, $77, $61, $69, $74, $20, $63, $61, $63, $68
    Data.b $65, $73, $2E, $6B, $65, $79, $73, $28, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $63, $6F, $6E, $73, $74, $20, $65, $78, $69, $73, $74, $73, $20, $3D, $20, $6E, $61, $6D, $65, $73
    Data.b $2E, $69, $6E, $63, $6C, $75, $64, $65, $73, $28, $63, $61, $63, $68, $65, $4E, $61, $6D, $65, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $63, $61, $63
    Data.b $68, $65, $20, $3D, $20, $65, $78, $69, $73, $74, $73, $20, $3F, $20, $61, $77, $61, $69, $74, $20
    Data.b $63, $61, $63, $68, $65, $73, $2E, $6F, $70, $65, $6E, $28, $63, $61, $63, $68, $65, $4E, $61, $6D
    Data.b $65, $29, $20, $3A, $20, $6E, $75, $6C, $6C, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $63, $6F, $6E, $73, $74, $20, $72, $65, $61, $64, $79, $20, $3D, $20, $42, $6F, $6F, $6C, $65, $61
    Data.b $6E, $28, $63, $61, $63, $68, $65, $29, $20, $26, $26, $20, $28, $61, $77, $61, $69, $74, $20, $50
    Data.b $72, $6F, $6D, $69, $73, $65, $2E, $61, $6C, $6C, $28, $0D, $0A, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $20, $20, $46, $49, $4C, $45, $53, $2E, $6D, $61, $70, $28, $70, $61, $74, $68, $20, $3D, $3E
    Data.b $20, $63, $61, $63, $68, $65, $2E, $6D, $61, $74, $63, $68, $28, $6E, $65, $77, $20, $55, $52, $4C
    Data.b $28, $70, $61, $74, $68, $2C, $20, $73, $63, $6F, $70, $65, $29, $2E, $68, $72, $65, $66, $29, $29
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $29, $29, $2E, $65, $76, $65, $72, $79, $28, $42
    Data.b $6F, $6F, $6C, $65, $61, $6E, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $70, $6F
    Data.b $72, $74, $2E, $70, $6F, $73, $74, $4D, $65, $73, $73, $61, $67, $65, $28, $7B, $0D, $0A, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $74, $79, $70, $65, $3A, $20, $27, $53, $42, $5F, $50, $57
    Data.b $41, $5F, $53, $54, $41, $54, $55, $53, $5F, $52, $45, $53, $55, $4C, $54, $27, $2C, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $61, $64, $79, $2C, $0D, $0A, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $63, $61, $63, $68, $65, $56, $65, $72, $73, $69, $6F, $6E, $3A
    Data.b $20, $56, $45, $52, $53, $49, $4F, $4E, $2C, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $20, $61, $70, $70, $56, $65, $72, $73, $69, $6F, $6E, $3A, $20, $41, $50, $50, $5F, $56, $45, $52
    Data.b $53, $49, $4F, $4E, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $29, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $7D, $20, $63, $61, $74, $63, $68, $20, $28, $65, $72, $72, $6F, $72, $29
    Data.b $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $6F, $6C, $65, $2E
    Data.b $65, $72, $72, $6F, $72, $28, $27, $50, $57, $41, $3A, $20, $6F, $66, $66, $6C, $69, $6E, $65, $20
    Data.b $73, $74, $61, $74, $75, $73, $20, $63, $68, $65, $63, $6B, $20, $66, $61, $69, $6C, $65, $64, $3A
    Data.b $27, $2C, $20, $65, $72, $72, $6F, $72, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $70, $6F, $72, $74, $2E, $70, $6F, $73, $74, $4D, $65, $73, $73, $61, $67, $65, $28, $7B, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $74, $79, $70, $65, $3A, $20, $27, $53, $42, $5F
    Data.b $50, $57, $41, $5F, $53, $54, $41, $54, $55, $53, $5F, $52, $45, $53, $55, $4C, $54, $27, $2C, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $61, $64, $79, $3A, $20, $66, $61
    Data.b $6C, $73, $65, $2C, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $63, $61, $63, $68
    Data.b $65, $56, $65, $72, $73, $69, $6F, $6E, $3A, $20, $56, $45, $52, $53, $49, $4F, $4E, $2C, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $61, $70, $70, $56, $65, $72, $73, $69, $6F, $6E
    Data.b $3A, $20, $41, $50, $50, $5F, $56, $45, $52, $53, $49, $4F, $4E, $2C, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $20, $20, $65, $72, $72, $6F, $72, $3A, $20, $27, $43, $41, $43, $48, $45, $5F
    Data.b $53, $54, $4F, $52, $41, $47, $45, $27, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20, $7D, $29, $28, $29
    Data.b $29, $3B, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $7D
    Data.b $0D, $0A, $20, $20, $69, $66, $20, $28, $65, $76, $65, $6E, $74, $2E, $64, $61, $74, $61, $2E, $74
    Data.b $79, $70, $65, $20, $3D, $3D, $3D, $20, $27, $53, $42, $5F, $50, $57, $41, $5F, $41, $43, $54, $49
    Data.b $56, $41, $54, $45, $27, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $65, $76, $65, $6E, $74, $2E
    Data.b $77, $61, $69, $74, $55, $6E, $74, $69, $6C, $28, $28, $61, $73, $79, $6E, $63, $20, $28, $29, $20
    Data.b $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $74, $72, $79, $20, $7B, $0D, $0A, $20
    Data.b $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $77, $69, $6E, $64, $6F, $77, $73
    Data.b $20, $3D, $20, $61, $77, $61, $69, $74, $20, $73, $65, $6C, $66, $2E, $63, $6C, $69, $65, $6E, $74
    Data.b $73, $2E, $6D, $61, $74, $63, $68, $41, $6C, $6C, $28, $7B, $20, $74, $79, $70, $65, $3A, $20, $27
    Data.b $77, $69, $6E, $64, $6F, $77, $27, $2C, $20, $69, $6E, $63, $6C, $75, $64, $65, $55, $6E, $63, $6F
    Data.b $6E, $74, $72, $6F, $6C, $6C, $65, $64, $3A, $20, $74, $72, $75, $65, $20, $7D, $29, $3B, $0D, $0A
    Data.b $20, $20, $20, $20, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $73, $63, $6F, $70, $65, $64
    Data.b $57, $69, $6E, $64, $6F, $77, $73, $20, $3D, $20, $77, $69, $6E, $64, $6F, $77, $73, $2E, $66, $69
    Data.b $6C, $74, $65, $72, $28, $63, $6C, $69, $65, $6E, $74, $20, $3D, $3E, $20, $63, $6C, $69, $65, $6E
    Data.b $74, $2E, $75, $72, $6C, $2E, $73, $74, $61, $72, $74, $73, $57, $69, $74, $68, $28, $73, $63, $6F
    Data.b $70, $65, $29, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $69, $66, $20, $28, $73
    Data.b $63, $6F, $70, $65, $64, $57, $69, $6E, $64, $6F, $77, $73, $2E, $6C, $65, $6E, $67, $74, $68, $20
    Data.b $21, $3D, $3D, $20, $31, $20, $7C, $7C, $20, $21, $65, $76, $65, $6E, $74, $2E, $73, $6F, $75, $72
    Data.b $63, $65, $20, $7C, $7C, $20, $73, $63, $6F, $70, $65, $64, $57, $69, $6E, $64, $6F, $77, $73, $5B
    Data.b $30, $5D, $2E, $69, $64, $20, $21, $3D, $3D, $20, $65, $76, $65, $6E, $74, $2E, $73, $6F, $75, $72
    Data.b $63, $65, $2E, $69, $64, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20
    Data.b $70, $6F, $72, $74, $2E, $70, $6F, $73, $74, $4D, $65, $73, $73, $61, $67, $65, $28, $7B, $20, $61
    Data.b $63, $63, $65, $70, $74, $65, $64, $3A, $20, $66, $61, $6C, $73, $65, $2C, $20, $63, $6F, $64, $65
    Data.b $3A, $20, $27, $4D, $55, $4C, $54, $49, $50, $4C, $45, $5F, $43, $4C, $49, $45, $4E, $54, $53, $27
    Data.b $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75
    Data.b $72, $6E, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $7D, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $20, $20, $70, $6F, $72, $74, $2E, $70, $6F, $73, $74, $4D, $65, $73, $73, $61, $67, $65
    Data.b $28, $7B, $20, $61, $63, $63, $65, $70, $74, $65, $64, $3A, $20, $74, $72, $75, $65, $2C, $20, $63
    Data.b $61, $63, $68, $65, $56, $65, $72, $73, $69, $6F, $6E, $3A, $20, $56, $45, $52, $53, $49, $4F, $4E
    Data.b $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $61, $77, $61, $69, $74, $20
    Data.b $73, $65, $6C, $66, $2E, $73, $6B, $69, $70, $57, $61, $69, $74, $69, $6E, $67, $28, $29, $3B, $0D
    Data.b $0A, $20, $20, $20, $20, $20, $20, $7D, $20, $63, $61, $74, $63, $68, $20, $28, $5F, $29, $20, $7B
    Data.b $0D, $0A, $20, $20, $20, $20, $20, $20, $20, $20, $70, $6F, $72, $74, $2E, $70, $6F, $73, $74, $4D
    Data.b $65, $73, $73, $61, $67, $65, $28, $7B, $20, $61, $63, $63, $65, $70, $74, $65, $64, $3A, $20, $66
    Data.b $61, $6C, $73, $65, $2C, $20, $63, $6F, $64, $65, $3A, $20, $27, $53, $45, $52, $56, $49, $43, $45
    Data.b $5F, $57, $4F, $52, $4B, $45, $52, $27, $20, $7D, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20
    Data.b $7D, $0D, $0A, $20, $20, $20, $20, $7D, $29, $28, $29, $29, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A
    Data.b $7D, $29, $3B, $0D, $0A, $0D, $0A, $73, $65, $6C, $66, $2E, $61, $64, $64, $45, $76, $65, $6E, $74
    Data.b $4C, $69, $73, $74, $65, $6E, $65, $72, $28, $27, $66, $65, $74, $63, $68, $27, $2C, $20, $65, $76
    Data.b $65, $6E, $74, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $63, $6F, $6E, $73, $74, $20, $72, $65
    Data.b $71, $75, $65, $73, $74, $20, $3D, $20, $65, $76, $65, $6E, $74, $2E, $72, $65, $71, $75, $65, $73
    Data.b $74, $3B, $0D, $0A, $20, $20, $69, $66, $20, $28, $72, $65, $71, $75, $65, $73, $74, $2E, $6D, $65
    Data.b $74, $68, $6F, $64, $20, $21, $3D, $3D, $20, $27, $47, $45, $54, $27, $20, $7C, $7C, $20, $72, $65
    Data.b $71, $75, $65, $73, $74, $2E, $68, $65, $61, $64, $65, $72, $73, $2E, $68, $61, $73, $28, $27, $41
    Data.b $75, $74, $68, $6F, $72, $69, $7A, $61, $74, $69, $6F, $6E, $27, $29, $29, $20, $72, $65, $74, $75
    Data.b $72, $6E, $3B, $0D, $0A, $20, $20, $63, $6F, $6E, $73, $74, $20, $75, $72, $6C, $20, $3D, $20, $6E
    Data.b $65, $77, $20, $55, $52, $4C, $28, $72, $65, $71, $75, $65, $73, $74, $2E, $75, $72, $6C, $29, $3B
    Data.b $0D, $0A, $20, $20, $69, $66, $20, $28, $21, $69, $73, $57, $69, $74, $68, $69, $6E, $53, $63, $6F
    Data.b $70, $65, $28, $75, $72, $6C, $29, $29, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $0D, $0A
    Data.b $20, $20, $63, $6F, $6E, $73, $74, $20, $65, $78, $63, $6C, $75, $64, $65, $64, $55, $72, $6C, $20
    Data.b $3D, $20, $6E, $65, $77, $20, $55, $52, $4C, $28, $75, $72, $6C, $2E, $68, $72, $65, $66, $29, $3B
    Data.b $0D, $0A, $20, $20, $65, $78, $63, $6C, $75, $64, $65, $64, $55, $72, $6C, $2E, $73, $65, $61, $72
    Data.b $63, $68, $20, $3D, $20, $27, $27, $3B, $0D, $0A, $20, $20, $69, $66, $20, $28, $69, $73, $45, $78
    Data.b $63, $6C, $75, $64, $65, $64, $28, $65, $78, $63, $6C, $75, $64, $65, $64, $55, $72, $6C, $29, $29
    Data.b $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $0D, $0A, $20, $20, $69, $66, $20, $28, $72, $65
    Data.b $71, $75, $65, $73, $74, $2E, $6D, $6F, $64, $65, $20, $3D, $3D, $3D, $20, $27, $6E, $61, $76, $69
    Data.b $67, $61, $74, $65, $27, $20, $26, $26, $20, $4E, $41, $56, $49, $47, $41, $54, $49, $4F, $4E, $5F
    Data.b $46, $41, $4C, $4C, $42, $41, $43, $4B, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E
    Data.b $73, $74, $20, $6E, $61, $76, $69, $67, $61, $74, $69, $6F, $6E, $55, $72, $6C, $20, $3D, $20, $6E
    Data.b $65, $77, $20, $55, $52, $4C, $28, $75, $72, $6C, $2E, $68, $72, $65, $66, $29, $3B, $0D, $0A, $20
    Data.b $20, $20, $20, $6E, $61, $76, $69, $67, $61, $74, $69, $6F, $6E, $55, $72, $6C, $2E, $73, $65, $61
    Data.b $72, $63, $68, $20, $3D, $20, $27, $27, $3B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74
    Data.b $20, $63, $61, $63, $68, $65, $4B, $65, $79, $20, $3D, $20, $61, $6C, $6C, $6F, $77, $65, $64, $2E
    Data.b $68, $61, $73, $28, $6E, $61, $76, $69, $67, $61, $74, $69, $6F, $6E, $55, $72, $6C, $2E, $68, $72
    Data.b $65, $66, $29, $20, $3F, $20, $6E, $61, $76, $69, $67, $61, $74, $69, $6F, $6E, $55, $72, $6C, $2E
    Data.b $68, $72, $65, $66, $20, $3A, $20, $65, $6E, $74, $72, $79, $55, $72, $6C, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $65, $76, $65, $6E, $74, $2E, $72, $65, $73, $70, $6F, $6E, $64, $57, $69, $74, $68, $28
    Data.b $28, $61, $73, $79, $6E, $63, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20
    Data.b $20, $20, $63, $6F, $6E, $73, $74, $20, $63, $61, $63, $68, $65, $20, $3D, $20, $61, $77, $61, $69
    Data.b $74, $20, $63, $61, $63, $68, $65, $73, $2E, $6F, $70, $65, $6E, $28, $63, $61, $63, $68, $65, $4E
    Data.b $61, $6D, $65, $29, $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20
    Data.b $28, $61, $77, $61, $69, $74, $20, $63, $61, $63, $68, $65, $2E, $6D, $61, $74, $63, $68, $28, $63
    Data.b $61, $63, $68, $65, $4B, $65, $79, $29, $29, $20, $7C, $7C, $20, $66, $65, $74, $63, $68, $28, $72
    Data.b $65, $71, $75, $65, $73, $74, $29, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $29, $28, $29, $29, $3B
    Data.b $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A
    Data.b $0D, $0A, $20, $20, $69, $66, $20, $28, $61, $6C, $6C, $6F, $77, $65, $64, $2E, $68, $61, $73, $28
    Data.b $75, $72, $6C, $2E, $68, $72, $65, $66, $29, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $65, $76
    Data.b $65, $6E, $74, $2E, $72, $65, $73, $70, $6F, $6E, $64, $57, $69, $74, $68, $28, $28, $61, $73, $79
    Data.b $6E, $63, $20, $28, $29, $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $63, $6F
    Data.b $6E, $73, $74, $20, $63, $61, $63, $68, $65, $20, $3D, $20, $61, $77, $61, $69, $74, $20, $63, $61
    Data.b $63, $68, $65, $73, $2E, $6F, $70, $65, $6E, $28, $63, $61, $63, $68, $65, $4E, $61, $6D, $65, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $28, $61, $77, $61
    Data.b $69, $74, $20, $63, $61, $63, $68, $65, $2E, $6D, $61, $74, $63, $68, $28, $75, $72, $6C, $2E, $68
    Data.b $72, $65, $66, $29, $29, $20, $7C, $7C, $20, $66, $65, $74, $63, $68, $28, $72, $65, $71, $75, $65
    Data.b $73, $74, $29, $3B, $0D, $0A, $20, $20, $20, $20, $7D, $29, $28, $29, $29, $3B, $0D, $0A, $20, $20
    Data.b $20, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $7D, $0D, $0A, $0D, $0A, $20, $20
    Data.b $69, $66, $20, $28, $21, $52, $55, $4E, $54, $49, $4D, $45, $5F, $43, $41, $43, $48, $45, $5F, $45
    Data.b $4E, $41, $42, $4C, $45, $44, $20, $7C, $7C, $20, $75, $72, $6C, $2E, $73, $65, $61, $72, $63, $68
    Data.b $20, $7C, $7C, $20, $72, $65, $71, $75, $65, $73, $74, $2E, $63, $72, $65, $64, $65, $6E, $74, $69
    Data.b $61, $6C, $73, $20, $21, $3D, $3D, $20, $27, $6F, $6D, $69, $74, $27, $20, $7C, $7C, $20, $21, $69
    Data.b $73, $52, $75, $6E, $74, $69, $6D, $65, $41, $6C, $6C, $6F, $77, $65, $64, $28, $75, $72, $6C, $29
    Data.b $29, $20, $72, $65, $74, $75, $72, $6E, $3B, $0D, $0A, $20, $20, $65, $76, $65, $6E, $74, $2E, $72
    Data.b $65, $73, $70, $6F, $6E, $64, $57, $69, $74, $68, $28, $28, $61, $73, $79, $6E, $63, $20, $28, $29
    Data.b $20, $3D, $3E, $20, $7B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $63, $61, $63
    Data.b $68, $65, $20, $3D, $20, $61, $77, $61, $69, $74, $20, $63, $61, $63, $68, $65, $73, $2E, $6F, $70
    Data.b $65, $6E, $28, $72, $75, $6E, $74, $69, $6D, $65, $43, $61, $63, $68, $65, $4E, $61, $6D, $65, $29
    Data.b $3B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $63, $61, $63, $68, $65, $64, $20
    Data.b $3D, $20, $61, $77, $61, $69, $74, $20, $63, $61, $63, $68, $65, $2E, $6D, $61, $74, $63, $68, $28
    Data.b $75, $72, $6C, $2E, $68, $72, $65, $66, $29, $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28
    Data.b $63, $61, $63, $68, $65, $64, $29, $20, $72, $65, $74, $75, $72, $6E, $20, $63, $61, $63, $68, $65
    Data.b $64, $3B, $0D, $0A, $20, $20, $20, $20, $63, $6F, $6E, $73, $74, $20, $72, $65, $73, $70, $6F, $6E
    Data.b $73, $65, $20, $3D, $20, $61, $77, $61, $69, $74, $20, $66, $65, $74, $63, $68, $28, $72, $65, $71
    Data.b $75, $65, $73, $74, $29, $3B, $0D, $0A, $20, $20, $20, $20, $69, $66, $20, $28, $69, $73, $50, $75
    Data.b $62, $6C, $69, $63, $52, $65, $73, $70, $6F, $6E, $73, $65, $28, $72, $65, $73, $70, $6F, $6E, $73
    Data.b $65, $29, $29, $20, $7B, $0D, $0A, $20, $20, $20, $20, $20, $20, $61, $77, $61, $69, $74, $20, $73
    Data.b $74, $6F, $72, $65, $52, $75, $6E, $74, $69, $6D, $65, $52, $65, $73, $70, $6F, $6E, $73, $65, $28
    Data.b $63, $61, $63, $68, $65, $2C, $20, $75, $72, $6C, $2E, $68, $72, $65, $66, $2C, $20, $72, $65, $73
    Data.b $70, $6F, $6E, $73, $65, $2E, $63, $6C, $6F, $6E, $65, $28, $29, $29, $3B, $0D, $0A, $20, $20, $20
    Data.b $20, $7D, $0D, $0A, $20, $20, $20, $20, $72, $65, $74, $75, $72, $6E, $20, $72, $65, $73, $70, $6F
    Data.b $6E, $73, $65, $3B, $0D, $0A, $20, $20, $7D, $29, $28, $29, $29, $3B, $0D, $0A, $7D, $29, $3B, $0D
    Data.b $0A
    WorkerEnd:
  EndDataSection
  ; END GENERATED EMBEDDED WEB ASSETS

  ; ===== Internal Procedures =====

  ; Encode the application version as a JSON string.
  Procedure.s VersionLiteral()
    Protected JSON.i = CreateJSON(#PB_Any), Result.s
    If Not JSON
      ProcedureReturn Chr(34) + Chr(34)
    EndIf
    SetJSONString(JSONValue(JSON), Configuration::AppVersion)
    Result = ComposeJSON(JSON)
    FreeJSON(JSON)
    ProcedureReturn Result
  EndProcedure

  ; ===== Public Procedures =====

  ; Generate the registration script from its template.
  Procedure.s Bootstrap()
    Protected Text.s = PeekS(?RegisterStart, ?RegisterEnd - ?RegisterStart, #PB_UTF8 | #PB_ByteLength)
    Text = ReplaceString(Text, "__APP_VERSION__", VersionLiteral())
    ProcedureReturn Text
  EndProcedure

  ; Read the embedded service worker template.
  Procedure.s Template()
    ProcedureReturn PeekS(?WorkerStart, ?WorkerEnd - ?WorkerStart, #PB_UTF8 | #PB_ByteLength)
  EndProcedure

  ; Generate the versioned service worker.
  Procedure.s Worker(Version.s, Files.s)
    Protected Text.s = ReplaceString(Template(), "__VERSION__", Chr(34) + Version + Chr(34))
    Protected RuntimeEnabled.s = "false", FallbackEnabled.s = "false"
    Text = ReplaceString(Text, "__APP_VERSION__", VersionLiteral())
    If Configuration::RuntimeCacheEnabled
      RuntimeEnabled = "true"
    EndIf
    If Configuration::NavigationFallback
      FallbackEnabled = "true"
    EndIf
    Text = ReplaceString(Text, "__FILES__", Files)
    Text = ReplaceString(Text, "__EXCLUDED__", Configuration::ExcludedJSON())
    Text = ReplaceString(Text, "__RUNTIME_CACHE_ENABLED__", RuntimeEnabled)
    Text = ReplaceString(Text, "__RUNTIME_CACHE_MAX_ENTRIES__", Str(Configuration::RuntimeCacheMaxEntries))
    Text = ReplaceString(Text, "__RUNTIME_CACHE_MAX_BYTES__", Str(Configuration::RuntimeCacheMaxBytes))
    Text = ReplaceString(Text, "__RUNTIME_CACHE_ALLOWLIST__", Configuration::RuntimeAllowlistJSON())
    Text = ReplaceString(Text, "__NAVIGATION_FALLBACK__", FallbackEnabled)
    ProcedureReturn Text
  EndProcedure
EndModule

; Compute the resource-based cache version.
Module ResourceHash
  ; ===== Public Procedures =====

  ; Serialize the precache file list.
  Procedure.s FileListJSON()
    Protected J.i = CreateJSON(#PB_Any), A.i = SetJSONArray(JSONValue(J)), Result.s, DefaultURL.s
    SetJSONString(AddJSONElement(A), "./" + ReplaceString(Configuration::Entry, "\", "/"))
    SetJSONString(AddJSONElement(A), "./manifest.webmanifest")
    SetJSONString(AddJSONElement(A), "./pwa-register.js")
    ForEach Configuration::Resources()
      If Not Configuration::IsExcluded(Configuration::Resources())
        DefaultURL = "./" + ReplaceString(Configuration::Resources(), "\", "/")
        SetJSONString(AddJSONElement(A), DefaultURL)
        ForEach Configuration::ResourceRequests()
          If LCase(Configuration::ResourceRequests()\Path) = LCase(Configuration::Resources()) And Configuration::ResourceRequests()\URL <> DefaultURL
            SetJSONString(AddJSONElement(A), Configuration::ResourceRequests()\URL)
          EndIf
        Next
      EndIf
    Next
    Result = ComposeJSON(J)
    FreeJSON(J)
    ProcedureReturn Result
  EndProcedure

  ; Calculate the cache version from build inputs.
  Procedure.s Calculate(HTML.s, Manifest.s, Bootstrap.s, WorkerTemplate.s)
    Protected J.i = CreateJSON(#PB_Any), A.i = SetJSONArray(JSONValue(J)), Item.i, Hash.s, Result.s
    UseSHA2Fingerprint()
    SetJSONString(AddJSONElement(A), FileListJSON())
    SetJSONString(AddJSONElement(A), Configuration::ExcludedJSON())
    SetJSONString(AddJSONElement(A), Configuration::CacheSettingsJSON())
    SetJSONString(AddJSONElement(A), Configuration::RuntimeAllowlistJSON())
    SetJSONString(AddJSONElement(A), StringFingerprint(HTML, #PB_Cipher_SHA2, 256, #PB_UTF8))
    SetJSONString(AddJSONElement(A), StringFingerprint(Manifest, #PB_Cipher_SHA2, 256, #PB_UTF8))
    SetJSONString(AddJSONElement(A), StringFingerprint(Bootstrap, #PB_Cipher_SHA2, 256, #PB_UTF8))
    SetJSONString(AddJSONElement(A), StringFingerprint(WorkerTemplate, #PB_Cipher_SHA2, 256, #PB_UTF8))
    ForEach Configuration::Resources()
      If Not Configuration::IsExcluded(Configuration::Resources())
        If Assets::IsPlanned(Configuration::Resources())
          Hash = FileFingerprint(Assets::SourceFor(Configuration::Resources()), #PB_Cipher_SHA2, 256)
        Else
          Hash = FileFingerprint(Configuration::Root + Configuration::Resources(), #PB_Cipher_SHA2, 256)
        EndIf
        If Hash = ""
          Diagnostics::Error("Ressource kann nicht gehasht werden: " + Configuration::Resources())
          FreeJSON(J)
          ProcedureReturn ""
        EndIf
        Item = AddJSONElement(A)
        SetJSONString(Item, Hash)
      EndIf
    Next
    Result = StringFingerprint(ComposeJSON(J), #PB_Cipher_SHA2, 256, #PB_UTF8)
    FreeJSON(J)
    ProcedureReturn LCase(Result)
  EndProcedure
EndModule

; Parse commands and orchestrate builds.
Module CLI
  ; ===== Internal Procedures =====

  ; Finalize the CLI operation and return its exit code.
  Procedure.i Finish(Code.i)
    Assets::Cleanup()
    BuildLock::Release()
    ProcedureReturn Code
  EndProcedure

  ; Report missing required resources.
  Procedure ReportMissing()
    Protected Count.i
    ForEach Configuration::MissingResources()
      If Not Assets::IsPlanned(Configuration::MissingResources())
        Count + 1
        If Count <= 20
          Diagnostics::Error("Fehlende oder unsichere lokale Ressource: " + Configuration::MissingResources())
        EndIf
      EndIf
    Next
    If Count > 20
      Diagnostics::Error("... und " + Str(Count - 20) + " weitere fehlende Ressourcen.")
    EndIf
  EndProcedure

  ; Identify a script generated by the toolkit.
  Procedure.i IsToolkitScript(Text.s)
    Protected Prefix.s = "/* SpiderBasic PWA Toolkit release 1.0.0 */"
    Protected LegacyPrefix.s = "/* SpiderBasic PWA Toolkit phase ", Phase.s
    If Left(Text, Len(Prefix)) = Prefix
      ProcedureReturn #True
    EndIf
    If Left(Text, Len(LegacyPrefix)) <> LegacyPrefix
      ProcedureReturn #False
    EndIf
    Phase = Mid(Text, Len(LegacyPrefix) + 1, 1)
    ProcedureReturn Bool(Phase >= "1" And Phase <= "9" And Mid(Text, Len(LegacyPrefix) + 2, 3) = " */")
  EndProcedure

  ; Publish the generated PWA files with recovery handling.
  Procedure.i Publish(HTML.s, Manifest.s, Bootstrap.s, Worker.s)
    Protected Dim Names.s(3), Dim Texts.s(3), Dim Existing.i(3)
    Protected Dim ExistingHash.s(3), Dim InstalledHash.s(3)
    Protected Backup.s, Stage.s, Path.s, Current.String, I.i, J.i, Rollback.i, Attempt.i
    Names(0) = Configuration::Entry : Texts(0) = HTML
    Names(1) = "manifest.webmanifest" : Texts(1) = Manifest
    Names(2) = "pwa-register.js" : Texts(2) = Bootstrap
    Names(3) = "sw.js" : Texts(3) = Worker
    For I = 0 To 3
      Path = Configuration::Root + Names(I)
      If FileSize(Path) <> -1
        If Not FileSystem::ReadUTF8(Path, @Current)
          Diagnostics::Error("Vorhandene Ausgabedatei ist nicht sicher lesbar: " + Names(I))
          ProcedureReturn #False
        EndIf
        If I = 1 And Not FindString(Current\s, Chr(34) + "x_spiderbasic_pwa_toolkit" + Chr(34))
          Diagnostics::Error("Fremdes Manifest wird nicht ueberschrieben.")
          ProcedureReturn #False
        EndIf
        If I > 1 And Not IsToolkitScript(Current\s)
          Diagnostics::Error("Fremde JavaScript-Datei wird nicht ueberschrieben: " + Names(I))
          ProcedureReturn #False
        EndIf
        UseSHA2Fingerprint()
        ExistingHash(I) = FileFingerprint(Path, #PB_Cipher_SHA2, 256)
        If ExistingHash(I) = ""
          Diagnostics::Error("Identitaet der bestehenden Ausgabedatei kann nicht ermittelt werden: " + Names(I))
          ProcedureReturn #False
        EndIf
        Existing(I) = #True
      EndIf
    Next
    For Attempt = 1 To 100
      Backup = Configuration::Root + ".pwa-backup-" + Str(Date()) + "-" + Str(Random(2147483647)) + "-" + Str(Attempt)
      If CreateDirectory(Backup)
        Break
      EndIf
    Next
    If Attempt > 100
      Diagnostics::Error("Sicherungsverzeichnis kann nicht erstellt werden.")
      ProcedureReturn #False
    EndIf
    Backup + "/"
    For I = 0 To 3
      If Existing(I) And Not CopyFile(Configuration::Root + Names(I), Backup + "original-" + Str(I))
        Diagnostics::Error("Sicherung fehlgeschlagen: " + Names(I) + "; Verzeichnis: " + Backup)
        ProcedureReturn #False
      EndIf
      Stage = Backup + "new-" + Str(I)
      If Not FileSystem::WriteExclusiveUTF8(Stage, Texts(I), Bool(I = 0))
        Diagnostics::Error("Vorbereitung fehlgeschlagen: " + Stage)
        ProcedureReturn #False
      EndIf
    Next
    For I = 0 To 3
      If Existing(I)
        Path = Configuration::Root + Names(I)
        UseSHA2Fingerprint()
        If FileFingerprint(Path, #PB_Cipher_SHA2, 256) <> ExistingHash(I) Or Not FileSystem::SafePath(Path)
          Diagnostics::Error("Ausgabedatei hat sich vor der Ersetzung veraendert: " + Names(I))
          Rollback = #True
          For J = I - 1 To 0 Step -1
            If Existing(J)
              If Not FileSystem::ReplaceFile(Backup + "original-" + Str(J), Configuration::Root + Names(J))
                Rollback = #False
              EndIf
            ElseIf Not DeleteFile(Configuration::Root + Names(J))
              Rollback = #False
            EndIf
          Next
          ProcedureReturn #False
        EndIf
      EndIf
      If Not FileSystem::ReplaceFile(Backup + "new-" + Str(I), Configuration::Root + Names(I))
        Diagnostics::Error("Schreiben fehlgeschlagen: " + Names(I) + "; Wiederherstellung aus " + Backup)
        Rollback = #True
        For J = I - 1 To 0 Step -1
          If Existing(J)
            UseSHA2Fingerprint()
            If InstalledHash(J) <> "" And FileFingerprint(Configuration::Root + Names(J), #PB_Cipher_SHA2, 256) <> InstalledHash(J)
              Rollback = #False
              Diagnostics::Error("Rollback abgebrochen: Ausgabedatei wurde nach der Installation geaendert: " + Names(J))
            ElseIf Not FileSystem::ReplaceFile(Backup + "original-" + Str(J), Configuration::Root + Names(J))
              Rollback = #False
              Diagnostics::Error("Wiederherstellung fehlgeschlagen: " + Names(J))
            EndIf
          Else
            UseSHA2Fingerprint()
            If InstalledHash(J) <> "" And FileFingerprint(Configuration::Root + Names(J), #PB_Cipher_SHA2, 256) <> InstalledHash(J)
              Rollback = #False
              Diagnostics::Error("Rollback abgebrochen: Neue Ausgabedatei wurde nach der Installation geaendert: " + Names(J))
            ElseIf Not DeleteFile(Configuration::Root + Names(J))
              Rollback = #False
              Diagnostics::Error("Neue Datei konnte nicht entfernt werden: " + Names(J))
            EndIf
          EndIf
        Next
        If Rollback
          Diagnostics::Info("Vorherige Dateien wiederhergestellt.")
        EndIf
        ProcedureReturn #False
      EndIf
      UseSHA2Fingerprint()
      InstalledHash(I) = FileFingerprint(Configuration::Root + Names(I), #PB_Cipher_SHA2, 256)
      If InstalledHash(I) = ""
        Diagnostics::Error("Installierte Ausgabedatei konnte nicht identitaetsgebunden verifiziert werden: " + Names(I))
        ProcedureReturn #False
      EndIf
    Next
    Diagnostics::Info("Sicherung: " + Backup)
    ProcedureReturn #True
  EndProcedure

  ; ===== Public Procedures =====

  ; Parse CLI arguments and execute the requested build operation.
  Procedure.i Run()
    Protected Mode.s, Config.s, OutputOverride.s, HtmlOverride.s, ReportPath.s, ReportFull.s, ConfigFull.s, Option.s
    Protected HTML.String, ManifestText.s, Bootstrap.s, Version.s, Worker.s, Report.s
    Protected Index.i, ParameterCount.i, HasOutput.i, HasHtml.i, HasReport.i, HasDryRun.i
    If CountProgramParameters() = 1
      Mode = ProgramParameter(0)
      If Mode = "--help"
        Diagnostics::Info("PWA-Builder --build|--validate|--diagnose <pwa.config.json> [--output <export-dir>] [--html <entry.html>] [--dry-run] [--report <report.json>]")
        Diagnostics::Info("--dry-run prueft ohne Aenderungen; --diagnose gibt einen maschinenlesbaren JSON-Bericht aus.")
        Diagnostics::Info("CLI-Overrides haben Vorrang vor gespeicherten Werten; relative Pfade beziehen sich auf die Konfiguration.")
        ProcedureReturn 0
      ElseIf Mode = "--version"
        Diagnostics::Info("PWA-Builder 1.0.0")
        ProcedureReturn 0
      EndIf
    EndIf
    ParameterCount = CountProgramParameters()
    If ParameterCount < 2
      Diagnostics::Error("Aufruf: PWA-Builder --build|--validate|--diagnose <pwa.config.json> [Optionen]")
      ProcedureReturn 2
    EndIf
    Mode = ProgramParameter(0)
    Config = ProgramParameter(1)
    If Mode <> "--build" And Mode <> "--validate" And Mode <> "--diagnose"
      Diagnostics::Error("Unbekannte Option: " + Mode)
      ProcedureReturn 2
    EndIf
    Index = 2
    While Index < ParameterCount
      Option = ProgramParameter(Index)
      If Option = "--output" And Not HasOutput And Index + 1 < ParameterCount
        OutputOverride = ProgramParameter(Index + 1)
        HasOutput = #True
        Index + 2
      ElseIf Option = "--html" And Not HasHtml And Index + 1 < ParameterCount
        HtmlOverride = ProgramParameter(Index + 1)
        HasHtml = #True
        Index + 2
      ElseIf Option = "--report" And Not HasReport And Index + 1 < ParameterCount
        ReportPath = ProgramParameter(Index + 1)
        HasReport = #True
        Index + 2
      ElseIf Option = "--dry-run" And Not HasDryRun
        HasDryRun = #True
        Index + 1
      Else
        Diagnostics::Error("Unbekannte oder doppelte Option: " + Option)
        ProcedureReturn 2
      EndIf
    Wend
    If (HasOutput And OutputOverride = "") Or (HasHtml And HtmlOverride = "") Or (HasReport And ReportPath = "")
      Diagnostics::Error("Parameterwert fuer --output, --html oder --report fehlt.")
      ProcedureReturn 2
    EndIf
    If HasDryRun And Mode <> "--build"
      Diagnostics::Error("--dry-run ist nur mit --build zulaessig.")
      ProcedureReturn 2
    EndIf
    If HtmlOverride <> "" And (FindString(HtmlOverride, "\") Or FindString(HtmlOverride, "/"))
      Diagnostics::Error("--html muss ein HTML-Dateiname direkt im Exportverzeichnis sein.")
      ProcedureReturn 2
    EndIf
    If Not Configuration::Load(Config, OutputOverride, HtmlOverride)
      ProcedureReturn Finish(3)
    EndIf
    If Not Assets::Plan()
      ProcedureReturn Finish(3)
    EndIf
    If Not HTMLIntegration::Prepare(@HTML) Or Not ResourceDiscovery::Collect(HTML\s)
      ProcedureReturn Finish(3)
    EndIf
    If HasReport
      ReportFull = FileSystem::Absolute(ReportPath)
      ConfigFull = FileSystem::Absolute(Config)
      If ReportFull = "" Or Not FileSystem::SafePath(GetPathPart(ReportFull)) Or FileSize(ReportFull) = -2 Or (FileSize(ReportFull) >= 0 And Not FileSystem::SafePath(ReportFull))
        Diagnostics::Error("Diagnosebericht kann nicht sicher geschrieben werden: " + ReportPath)
        ProcedureReturn Finish(4)
      EndIf
      If LCase(Left(ReportFull, Len(Configuration::Root))) = LCase(Configuration::Root) Or LCase(ReportFull) = LCase(ConfigFull)
        Diagnostics::Error("Diagnosebericht muss ausserhalb von Export und Konfigurationsdatei liegen.")
        ProcedureReturn Finish(2)
      EndIf
    EndIf
    Report = ResourceDiscovery::ReportJSON()
    If HasReport And Not FileSystem::WriteUTF8(ReportFull, Report)
      Diagnostics::Error("Diagnosebericht konnte nicht geschrieben werden: " + ReportPath)
      ProcedureReturn Finish(4)
    EndIf
    If Mode = "--diagnose"
      Diagnostics::Info(Report)
      If ResourceDiscovery::HasMissing()
        ReportMissing()
        ProcedureReturn Finish(3)
      EndIf
      ProcedureReturn Finish(0)
    EndIf
    If ResourceDiscovery::HasMissing()
      ReportMissing()
      ProcedureReturn Finish(3)
    EndIf
    ManifestText = Manifest::Create()
    Bootstrap = ServiceWorker::Bootstrap()
    Version = ResourceHash::Calculate(HTML\s, ManifestText, Bootstrap, ServiceWorker::Template())
    If Version = ""
      ProcedureReturn Finish(3)
    EndIf
    If Mode = "--validate"
      Diagnostics::Info("Ressourcenplan geprueft (" + Str(ListSize(Configuration::Resources())) + " Dateien). Cache-Version: " + Version)
      Diagnostics::Info("Dynamische oder seltene Feature-Abhaengigkeiten sind nicht vollstaendig nachweisbar.")
      ProcedureReturn Finish(0)
    EndIf
    If HasDryRun
      Diagnostics::Info("Dry-Run erfolgreich; keine Ausgabedateien geaendert. Cache-Version: " + Version)
      ProcedureReturn Finish(0)
    EndIf
    Worker = ServiceWorker::Worker(Version, ResourceHash::FileListJSON())
    If Not BuildLock::Acquire()
      ProcedureReturn Finish(4)
    EndIf
    If Not Assets::Apply()
      ProcedureReturn Finish(4)
    EndIf
    If Not Publish(HTML\s, ManifestText, Bootstrap, Worker)
      Assets::Rollback()
      ProcedureReturn Finish(4)
    EndIf
    If Not Assets::Commit()
      Diagnostics::Error("Builddateien wurden erstellt, aber temporaere Ressourcen konnten nicht vollstaendig bereinigt werden.")
      ProcedureReturn Finish(4)
    EndIf
    Diagnostics::Info("PWA erstellt. Cache-Version: " + Version)
    Diagnostics::Info("Dynamische oder seltene Feature-Abhaengigkeiten muessen im Browser weiterhin geprueft werden.")
    ProcedureReturn Finish(0)
  EndProcedure
EndModule

