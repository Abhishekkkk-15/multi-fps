# shared/src/protocol

Wire protocol shared by client and server: message type enum/discriminated union,
`InputCommand` shape, `WorldSnapshot` shape, tick-rate and other protocol
constants. This is the contract both sides compile against so they can never
silently drift out of sync.
