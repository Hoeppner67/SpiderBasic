# IndexedDB-Wiederanlauf

Beim Neustart werden Object Stores, Dataset, Head, Snapshot, Format,
Schlüsselkontext und HMAC geprüft. Ein unklarer Commit wird anhand des
Operationsdatensatzes und des atomar bestätigten Heads abgeglichen, nie
automatisch als Erfolg oder Verlust behandelt.
