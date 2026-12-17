import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DocumentUploader } from '../components/workspace/DocumentUploader';

describe('DocumentUploader', () => {
  it('accepts valid image files and calls onFileSelect', () => {
    const onFileSelect = vi.fn();
    render(
      <DocumentUploader
        loadingStage="idle"
        uploadProgress={0}
        selectedFile={null}
        onFileSelect={onFileSelect}
      />,
    );

    const input = screen.getByTestId('document-file-input') as HTMLInputElement;
    const validFile = new File(['mock-png-bytes'], 'invoice_01.png', {
      type: 'image/png',
    });

    fireEvent.change(input, { target: { files: [validFile] } });

    expect(onFileSelect).toHaveBeenCalledTimes(1);
    expect(onFileSelect).toHaveBeenCalledWith(validFile);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('rejects unsupported file extensions with a validation error', () => {
    const onFileSelect = vi.fn();
    render(
      <DocumentUploader
        loadingStage="idle"
        uploadProgress={0}
        selectedFile={null}
        onFileSelect={onFileSelect}
      />,
    );

    const input = screen.getByTestId('document-file-input') as HTMLInputElement;
    const invalidFile = new File(['pdf-bytes'], 'contract.pdf', {
      type: 'application/pdf',
    });

    fireEvent.change(input, { target: { files: [invalidFile] } });

    expect(onFileSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported file type/i);
  });

  it('rejects files exceeding 15 MB', () => {
    const onFileSelect = vi.fn();
    render(
      <DocumentUploader
        loadingStage="idle"
        uploadProgress={0}
        selectedFile={null}
        onFileSelect={onFileSelect}
      />,
    );

    const input = screen.getByTestId('document-file-input') as HTMLInputElement;
    const oversizedFile = new File(['x'], 'huge_scan.tiff', {
      type: 'image/tiff',
    });
    Object.defineProperty(oversizedFile, 'size', { value: 16 * 1024 * 1024 });

    fireEvent.change(input, { target: { files: [oversizedFile] } });

    expect(onFileSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/15 MB limit/i);
  });

  it('renders upload progress bar and file metadata while uploading', () => {
    render(
      <DocumentUploader
        loadingStage="uploading"
        uploadProgress={64}
        selectedFile={{ name: 'receipt.jpg', size: 204800 }}
        onFileSelect={vi.fn()}
      />,
    );

    expect(screen.getByText('Uploading document...')).toBeInTheDocument();
    expect(screen.getByText('receipt.jpg')).toBeInTheDocument();
    expect(screen.getByText('64%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '64');
  });
});
