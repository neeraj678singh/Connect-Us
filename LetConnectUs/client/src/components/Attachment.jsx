import { FileText } from "lucide-react";
import { attachmentUrl } from "../services/messaging.service.js";

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function Attachment({ conversationId, messageId, file }) {
  const url = attachmentUrl(conversationId, messageId);
  if (file.mimeType.startsWith("image/")) {
    return (
      <a href={url} target="_blank" rel="noreferrer">
        <img className="attachment-media" src={url} alt={file.name} />
      </a>
    );
  }
  if (file.mimeType.startsWith("video/")) {
    return <video className="attachment-media" src={url} controls preload="metadata" />;
  }
  if (file.mimeType.startsWith("audio/")) {
    return <audio className="attachment-audio" src={url} controls preload="metadata" />;
  }
  return (
    <a className="attachment-file" href={url} download={file.name}>
      <FileText size={22} />
      <span>{file.name}<small>{formatSize(file.size)}</small></span>
    </a>
  );
}

export default Attachment;
