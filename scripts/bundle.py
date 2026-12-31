"""Package only the runtime files selected and validated by package.mjs."""

import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

target = Path(sys.argv[1])
files = sys.argv[2:]
target.parent.mkdir(exist_ok=True)

with ZipFile(target, "w") as archive:
    for path in sorted(files):
        content = Path(path).read_bytes()
        # Fixed timestamps and permissions make repeat builds reproducible.
        entry = ZipInfo(path)
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, content, compress_type=ZIP_DEFLATED)

with ZipFile(target) as archive:
    if archive.testzip() is not None:
        raise ValueError(f"Corrupt archive: {target}")
print(target)
