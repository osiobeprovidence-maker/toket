import { useState } from 'react';
import { Camera, X, AlertCircle, Loader2 } from 'lucide-react';
import { updateAccountAvatar } from '../services/authService';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface ChangeProfilePictureModalProps {
  profile: { id: string; avatarUrl: string };
  onSuccess: (avatarUrl: string) => void;
  onClose: () => void;
}

export function ChangeProfilePictureModal({
  profile,
  onSuccess,
  onClose,
}: ChangeProfilePictureModalProps) {
  useModalBehavior(onClose);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Unsupported file format. Please choose a JPG, PNG, or WEBP image.');
      return;
    }

    const maxSize = 5 * 1024 * 1024; // 5 MB
    if (file.size > maxSize) {
      setUploadError('File too large. Please choose an image smaller than 5 MB.');
      return;
    }

    setUploadError(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadError(null);
    try {
      const result = await updateAccountAvatar(selectedFile);
      if (!result.ok) {
        setUploadError(result.error ?? 'Could not upload profile picture.');
        return;
      }
      if (result.profile) {
        onSuccess(result.profile.avatarUrl);
      }
      onClose();
    } catch {
      setUploadError('Could not upload profile picture.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-profile-picture-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] p-6 sm:p-7 animate-fade-slide-up">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="change-profile-picture-title" className="font-display text-lg font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
              Change profile picture
            </h2>
            <p className="mt-0.5 text-sm text-[#646870] dark:text-[#9499A6]">
              Upload a new profile picture to personalize your tocket account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close change profile picture"
            className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          {/* Current preview */}
          <div className="flex items-center justify-center space-x-4">
            <div className="relative w-32 h-32 rounded-full overflow-hidden border border-black/[0.08] dark:border-white/[0.1] bg-[#FAFAFA] dark:bg-[#101319]">
              {previewUrl ? (
                <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <img src={profile.avatarUrl || ''} alt="Current" className="w-full h-full object-cover" />
              )}
              <button
                type="button"
                onClick={handleRemoveFile}
                disabled={!selectedFile}
                className="absolute -right-1 -bottom-1 flex items-center justify-center w-6 h-6 rounded-full bg-white dark:bg-[#14171E] border border-black/[0.1] dark:border-white/[0.1] shadow-sm text-[#646870] dark:text-[#F5F6F8] hover:bg-black/[0.05] dark:hover:bg-white/[0.05] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Remove selected file"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
            <div className="text-sm text-[#646870] dark:text-[#9499A6]">
              {selectedFile ? 'New photo selected' : 'Current profile picture'}
            </div>
          </div>

          {/* File input */}
          <div className="flex items-center justify-center">
            <label className="cursor-pointer flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl border-2 border-dashed border-black/[0.12] dark:border-white/[0.14] px-6 py-3 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors">
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>Choose file</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {uploadError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3 py-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isUploading || !selectedFile}
            className="min-h-[44px] rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-40 disabled:pointer-events-none px-5 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            {isUploading ? (
              <div className="flex items-center gap-1">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Saving...</span>
              </div>
            ) : (
              <span>Save</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default ChangeProfilePictureModal;
