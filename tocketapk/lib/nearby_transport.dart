/// Platform boundary for a future consent-based local peer transport.
///
/// The current Android build intentionally has no implementation. Chat remains
/// online through Convex, and callers must not infer peer connectivity from
/// this interface until a real transport reports an authenticated connection.
abstract interface class NearbyTransport {
  bool get supported;
  Future<List<NearbyPeer>> discoverNearbyDevices();
  Future<void> connectToPeer(String peerId);
  Future<void> disconnectFromPeer(String peerId);
  Future<void> sendPeerMessage(String peerId, List<int> encryptedPayload);
  Stream<NearbyPeerMessage> get receivedMessages;
  Future<NearbyConnectionStatus> getNearbyConnectionStatus();
  Future<void> synchronisePendingMessages();
}

class NearbyPeer {
  final String id;
  final String displayLabel;
  const NearbyPeer({required this.id, required this.displayLabel});
}

class NearbyPeerMessage {
  final String messageId;
  final String peerId;
  final List<int> encryptedPayload;
  const NearbyPeerMessage({required this.messageId, required this.peerId, required this.encryptedPayload});
}

enum NearbyConnectionStatus { unsupported, online, nearby, offline, syncing }

class UnsupportedNearbyTransport implements NearbyTransport {
  const UnsupportedNearbyTransport();
  @override
  bool get supported => false;
  @override
  Stream<NearbyPeerMessage> get receivedMessages => const Stream.empty();
  @override
  Future<List<NearbyPeer>> discoverNearbyDevices() async => const [];
  @override
  Future<void> connectToPeer(String peerId) async => throw UnsupportedError('Nearby transport is not available on this build.');
  @override
  Future<void> disconnectFromPeer(String peerId) async => throw UnsupportedError('Nearby transport is not available on this build.');
  @override
  Future<void> sendPeerMessage(String peerId, List<int> encryptedPayload) async => throw UnsupportedError('Nearby transport is not available on this build.');
  @override
  Future<NearbyConnectionStatus> getNearbyConnectionStatus() async => NearbyConnectionStatus.unsupported;
  @override
  Future<void> synchronisePendingMessages() async => throw UnsupportedError('Nearby transport is not available on this build.');
}
