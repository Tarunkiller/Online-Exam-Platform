let activeCameraStream: MediaStream | null = null;

export function setExamCameraStream(stream: MediaStream): void {
  stopExamCameraStream();
  activeCameraStream = stream;
}

export function getExamCameraStream(): MediaStream | null {
  return activeCameraStream;
}

export function stopExamCameraStream(): void {
  activeCameraStream?.getTracks().forEach((track) => track.stop());
  activeCameraStream = null;
}
