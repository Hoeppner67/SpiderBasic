# Third-party components and provenance

SBML 1.0 applies only to materials the toolkit author has the right to license.
It does not replace third-party license terms. No third-party component is
relicensed under SBML.

## PureBasic-compiled programs

`PWA-Builder.exe` and `PWA-Manager.exe` are compiled with PureBasic 6.41 x64.
Fantaisie Software's official FAQ permits creating and distributing commercial
applications without an additional fee. Its terms describe the user-based
compiler license and state that compiled programs need no separate runtime.
The compiler and its development tools are not included in either archive.

The actual commented builds show the `ImagePluginPNG` plugin and calls to
`UsePNGImageDecoder()` and `UsePNGImageEncoder()`. PureBasic documents that only
the image encoders and decoders used by an application are linked into its
executable. The official PureBasic application notices identify the PNG
Reference Library (libpng) and zlib; both notices are reproduced below. The
exact versions embedded by PureBasic are not published in the installed
compiler files.

The builds call `UseSHA2Fingerprint()` and use the PureBasic
`PB_UseSHA2Fingerprint` plugin. PureBasic 6.41 x64 supplies this as
`PureLibraries\CipherSHA2` (26,326 bytes; SHA-256
`134B8C0510F7C293AEE773DD74D51AAAFF6B80A8431DE66B94459E4043DCF4B6`), a
compiler library archive, not a separately installed third-party DLL. Its
archive metadata names `sha256.obj`, `sha512.obj`, and `byte_order.obj` under
PureBasic's `v6.40\build\x64\ciphersha2\Sources` tree and contains RHash
symbols including `rhash_ctz` and `rhash_swap_copy_str_to_u32`. These names and
the SHA-224/256/384/512 implementation match the corresponding sources in
RHash by Aleksey Kravchenko. The exact upstream commit used for the PureBasic
objects is not recorded in the archive.

PureBasic's official application terms permit distributing independently
compiled applications and do not state a separate notice requirement for this
standard compiler plugin. The PureBasic application-license reference lists
several runtime/compiler components; its LZMA section attributes an SHA-256
implementation in the LZMA SDK to Wei Dai (Crypto++), but does not identify
the separate `CipherSHA2` plugin. The `CipherSHA2` archive is part of the
installed PureBasic toolchain and is linked into the executables; neither the
plugin archive nor its object files are shipped separately. Its exact upstream
revision is not recorded, and no additional licensing obligation for the
regular plugin is stated in the supplied PureBasic terms. The RHash source
match and 0BSD attribution below are retained as informative provenance, not
as an extra distribution condition.

The following attribution is included for transparency; it is not a
PureBasic-imposed notice requirement:

```text
SHA-224/256/384/512 implementation and byte-order routines derived from
RHash by Aleksey Kravchenko. BSD Zero Clause License (0BSD).
https://github.com/rhash/RHash
```

**SHA-2 fingerprint component distribution status: PASS** for the compiled
Builder and Manager under the supplied PureBasic application terms. The
exact upstream revision does not create a separate blocker. This does not
authorize redistributing the PureBasic plugin archive itself.

The audited PE imports are Windows system DLLs; neither a PureBasic runtime DLL
nor a separate third-party DLL is bundled. Windows system components remain
subject to Microsoft's terms.

## libpng

The following notice is reproduced from the PureBasic application license
reference. The exact libpng version embedded in the programs was not exposed by
the compiler installation.

```text
libpng versions 1.2.6, August 15, 2004, through 1.5.12, July 11, 2012, are
Copyright (c) 2004, 2006-2012 Glenn Randers-Pehrson, and are
distributed according to the same disclaimer and license as libpng-1.2.5
with the following individual added to the list of Contributing Authors:

   Cosmin Truta

libpng versions 1.0.7, July 1, 2000, through 1.2.5, October 3, 2002, are
Copyright (c) 2000-2002 Glenn Randers-Pehrson, and are distributed according
to the same disclaimer and license as libpng-1.0.6 with the following
individuals added to the list of Contributing Authors:

   Simon-Pierre Cadieux
   Eric S. Raymond
   Gilles Vollant

and with the following additions to the disclaimer:

   There is no warranty against interference with your enjoyment of the
   library or against infringement.  There is no warranty that our efforts
   or the library will fulfill any of your particular purposes or needs.
   This library is provided with all faults, and the entire risk of
   satisfactory quality, performance, accuracy, and effort is with the user.

libpng versions 0.97, January 1998, through 1.0.6, March 20, 2000, are
Copyright (c) 1998, 1999, 2000 Glenn Randers-Pehrson, and are distributed
according to the same disclaimer and license as libpng-0.96, with the
following individuals added to the list of Contributing Authors:

   Tom Lane
   Glenn Randers-Pehrson
   Willem van Schaik

libpng versions 0.89, June 1996, through 0.96, May 1997, are
Copyright (c) 1996, 1997 Andreas Dilger
Distributed according to the same disclaimer and license as libpng-0.88,
with the following individuals added to the list of Contributing Authors:

   John Bowler
   Kevin Bracey
   Sam Bushell
   Magnus Holmgren
   Greg Roelofs
   Tom Tanner

libpng versions 0.5, May 1995, through 0.88, January 1996, are
Copyright (c) 1995, 1996 Guy Eric Schalnat, Group 42, Inc.

For the purposes of this copyright and license, "Contributing Authors" is
defined as the following set of individuals:

   Andreas Dilger
   Dave Martindale
   Guy Eric Schalnat
   Paul Schmidt
   Tim Wegner

The PNG Reference Library is supplied "AS IS". The Contributing Authors and
Group 42, Inc. disclaim all warranties, expressed or implied, including,
without limitation, the warranties of merchantability and of fitness for any
purpose. The Contributing Authors and Group 42, Inc. assume no liability for
direct, indirect, incidental, special, exemplary, or consequential damages,
which may result from the use of the PNG Reference Library, even if advised of
the possibility of such damage.

Permission is hereby granted to use, copy, modify, and distribute this source
code, or portions hereof, for any purpose, without fee, subject to the
following restrictions:

  1. The origin of this source code must not be misrepresented.

  2. Altered versions must be plainly marked as such and must not be
     misrepresented as being the original source.

  3. This Copyright notice may not be removed or altered from any source or
     altered source distribution.

The Contributing Authors and Group 42, Inc. specifically permit, without fee,
and encourage the use of this source code as a component to supporting the PNG
file format in commercial products. If you use this source code in a product,
acknowledgment is not required but would be appreciated.
```

## zlib

The following notice is reproduced from the PureBasic application license
reference:

```text
Copyright (C) 1995-2012 Jean-loup Gailly and Mark Adler

This software is provided 'as-is', without any express or implied warranty.
In no event will the authors be held liable for any damages arising from the
use of this software.

Permission is granted to anyone to use this software for any purpose,
including commercial applications, and to alter it and redistribute it
freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not claim
   that you wrote the original software. If you use this software in a
   product, an acknowledgment in the product documentation would be
   appreciated but is not required.
2. Altered source versions must be plainly marked as such, and must not be
   misrepresented as being the original software.
3. This notice may not be removed or altered from any source distribution.
```

## SpiderBasic, documentation, and optional test tools

SpiderBasic 4.00 and its compiler are separate Fantaisie Software products;
neither the compiler nor SpiderBasic runtime/export files are included in these
archives. The internal Phase 7.3 build requires separately provided WebUI 1.0.1
and SecureSQLite 1.0.0 project directories. Those modules and generated test
exports are intentionally excluded from both archives.

WebUI-derived documentation assets remain subject to the WebUI Free Use License
1.0 at `Documentation/assets/WFUL-LICENSE`; their license is not replaced by
SBML. The Source package includes the original WebUI `style.css` and
`documentation.js`; the documentation CSS is byte-identical to the separate
WebUI project's CSS, and the Toolkit's `documentation.js` is an identified
adaptation. The bilingual command-page templates are retained in the source
package as WebUI-based source templates. Toolkit-specific reference pages,
the generator, and `search-index.js` are generated from toolkit-owned source
data.

The package's documentation tree contains no image, icon, or font files; its
theme/menu glyphs are text characters and its CSS uses system fonts. The
JavaScript implements local search and safe syntax rendering; no Prism,
highlight.js, remote CDN, or other bundled third-party documentation runtime
was found. Tabler SVGs and the Acorn development dependency listed in the
separate WebUI project's third-party notices are not included in the toolkit
documentation or packages.

The WebUI Free Use License (WFUL) 1.0 grants use and distribution of
project-owned WebUI resources within applications, subject to retaining the
license and applicable copyright information and to separate third-party
terms. The package includes the WFUL copy and this notice; the adaptation
header on `documentation.js` identifies its source and changes. The toolkit
documentation inventory found no separately licensed third-party fonts,
images, icons, search library, or syntax-highlighting runtime. The Tabler
demo icons and Acorn development dependency from the separate WebUI project
are excluded.

**Documentation distribution status: PASS under WFUL 1.0** for the
identified WebUI-owned documentation assets and templates. No additional
project-specific rights confirmation is required by the license terms
provided. This conclusion does not extend to any third-party resource not
identified in this inventory.

**User resource authorization: USER APPROVED.** The user explicitly approved
use, adaptation, and distribution within the PWA Toolkit of resources from
their own projects, including the inventoried WebUI-derived documentation
resources, to the extent they hold the necessary rights. This approval does
not replace WFUL 1.0 or any other third-party license and does not cover
excluded WebUI/SecureSQLite modules or generated integration-test exports.

Playwright Core, Node.js, Python, and Microsoft Edge are not included. They are
needed only for optional development or browser tests and retain their own
licenses. No SpiderBasic application export or its third-party JavaScript,
WebAssembly, fonts, or runtime libraries is included.

## Authoritative references

- [PureBasic FAQ](https://www.purebasic.com/german/faq.php)
- [PureBasic terms and conditions](https://www.purebasic.com/documentation/mainguide/avertis.html)
- [PureBasic image-plugin overview](https://www.purebasic.com/documentation/imageplugin/index.html)
- [PureBasic PNG decoder command](https://www.purebasic.com/documentation/imageplugin/usepngimagedecoder.html)
- [PureBasic application component licenses](https://www.purebasic.com/documentation/reference/license_application.html)
- [PureBasic application component licenses (German)](https://www.purebasic.com/german/documentation/reference/license_application.html)
- [PureBasic SHA-2 plugin reference](https://www.purebasic.com/documentation/cipher/usesha2fingerprint.html)
- [PureBasic FileFingerprint reference](https://www.purebasic.com/documentation/cipher/filefingerprint.html)
- [RHash v1.4.3 0BSD license](https://github.com/rhash/RHash/blob/v1.4.3/COPYING)
- [RHash commit recording the 0BSD license change](https://github.com/rhash/RHash/commit/007a303dacb1ad27fb64e2133dfb8b4e28428af2)
- [RHash SHA-256 source](https://github.com/rhash/RHash/blob/v1.4.3/librhash/sha256.c)
- [RHash SHA-512 source](https://github.com/rhash/RHash/blob/v1.4.3/librhash/sha512.c)
- [RHash byte-order source](https://github.com/rhash/RHash/blob/v1.4.3/librhash/byte_order.c)
