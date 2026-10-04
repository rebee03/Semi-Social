import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchFiles, uploadFile, deleteFile } from '../services/api';
import { FileItem } from '../types';
import { Modal } from '../components/Modal';
import {
  FolderArchive,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  FileCode,
  File as FileGeneric,
  Search,
  Eye,
  Trash2,
  HardDrive,
  AlertCircle,
  ExternalLink
} from 'lucide-react';

export const FilesPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'text'>('all');

  // Upload Modal State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customTextContent, setCustomTextContent] = useState('');
  const [customFileName, setCustomFileName] = useState('');
  const [uploadMode, setUploadMode] = useState<'file' | 'text'>('file');
  const [isUploading, setIsUploading] = useState(false);

  // File Viewer Modal State
  const [viewingFile, setViewingFile] = useState<FileItem | null>(null);
  const [textContent, setTextContent] = useState<string>('');
  const [isLoadingContent, setIsLoadingContent] = useState(false);

  // Delete Confirm State
  const [deletingFileId, setDeletingFileId] = useState<number | null>(null);

  const loadFiles = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const data = await fetchFiles(user.id);
      setFiles(data);
    } catch (err: any) {
      showToast(err.message || 'Error al cargar los archivos', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, [user]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsUploading(true);
    try {
      if (uploadMode === 'file') {
        if (!selectedFile) {
          showToast('Selecciona un archivo para subir', 'warning');
          return;
        }

        const formData = new FormData();
        formData.append('userId', String(user.id));
        formData.append('file', selectedFile);

        const res = await uploadFile(formData, user.id);
        setFiles((prev) => [res.file, ...prev]);
        showToast('Archivo subido exitosamente', 'success');
      } else {
        if (!customFileName.trim() || !customTextContent.trim()) {
          showToast('Nombre y contenido del archivo son requeridos', 'warning');
          return;
        }

        const fileNameFormatted = customFileName.endsWith('.txt') ? customFileName : `${customFileName}.txt`;
        const res = await uploadFile(
          {
            userId: user.id,
            filename: fileNameFormatted,
            file_type: 'text/plain',
            file_content: customTextContent
          },
          user.id
        );
        setFiles((prev) => [res.file, ...prev]);
        showToast('Documento guardado exitosamente', 'success');
      }

      setIsUploadModalOpen(false);
      setSelectedFile(null);
      setCustomFileName('');
      setCustomTextContent('');
    } catch (err: any) {
      showToast(err.message || 'Error al cargar el archivo', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenViewer = async (file: FileItem) => {
    setViewingFile(file);
    setTextContent('');

    if (file.file_type.startsWith('text/') || file.file_type.includes('json') || file.filename.endsWith('.txt') || file.filename.endsWith('.md')) {
      setIsLoadingContent(true);
      try {
        if (file.file_url.startsWith('http')) {
          const res = await fetch(file.file_url);
          const text = await res.text();
          setTextContent(text);
        } else {
          setTextContent(file.file_url);
        }
      } catch (err) {
        setTextContent(file.file_url || 'No se pudo cargar el contenido del archivo.');
      } finally {
        setIsLoadingContent(false);
      }
    }
  };

  const handleDeleteFile = async (id: number) => {
    if (!user) return;
    try {
      await deleteFile(id, user.id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
      showToast('Archivo eliminado correctamente', 'success');
      setDeletingFileId(null);
    } catch (err: any) {
      showToast(err.message || 'Error al eliminar el archivo', 'error');
    }
  };

  const getFileIcon = (fileType: string, filename: string) => {
    if (fileType.startsWith('image/')) {
      return <ImageIcon size={20} color="var(--c-accent)" />;
    }
    if (fileType.includes('json') || fileType.includes('javascript') || fileType.includes('typescript')) {
      return <FileCode size={20} color="var(--warning)" />;
    }
    if (fileType.startsWith('text/') || filename.endsWith('.txt') || filename.endsWith('.md')) {
      return <FileText size={20} color="var(--success)" />;
    }
    return <FileGeneric size={20} color="var(--text-secondary)" />;
  };

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const filteredFiles = files.filter((f) => {
    const matchesSearch = f.filename.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (typeFilter === 'image') return f.file_type.startsWith('image/');
    if (typeFilter === 'text') return f.file_type.startsWith('text/') || f.filename.endsWith('.txt') || f.filename.endsWith('.md');
    return true;
  });

  const totalFiles = files.length;
  const imageFilesCount = files.filter((f) => f.file_type.startsWith('image/')).length;
  const textFilesCount = files.filter((f) => f.file_type.startsWith('text/') || f.filename.endsWith('.txt') || f.filename.endsWith('.md')).length;
  const totalSizeBytes = files.reduce((acc, curr) => acc + (Number(curr.file_size) || 0), 0);

  return (
    <div className="page-container animate-fade">
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.75rem'
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.2rem' }}>Archivos</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Almacenamiento y visualización de documentos e imágenes
          </p>
        </div>

        <button onClick={() => setIsUploadModalOpen(true)} className="btn btn-primary">
          <UploadCloud size={16} />
          Subir Archivo
        </button>
      </div>

      {/* Stats Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem'
        }}
      >
        <div className="card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Archivos</span>
              <h3 style={{ fontSize: '1.5rem', marginTop: '0.2rem' }}>{totalFiles}</h3>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
              }}
            >
              <FolderArchive size={20} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Imágenes</span>
              <h3 style={{ fontSize: '1.5rem', marginTop: '0.2rem', color: 'var(--c-accent)' }}>
                {imageFilesCount}
              </h3>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--c-accent-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--c-accent)'
              }}
            >
              <ImageIcon size={20} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Documentos</span>
              <h3 style={{ fontSize: '1.5rem', marginTop: '0.2rem', color: 'var(--success)' }}>
                {textFilesCount}
              </h3>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--success-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--success)'
              }}
            >
              <FileText size={20} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '1.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Espacio</span>
              <h3 style={{ fontSize: '1.5rem', marginTop: '0.2rem' }}>
                {formatFileSize(totalSizeBytes)}
              </h3>
            </div>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
              }}
            >
              <HardDrive size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        className="panel"
        style={{
          padding: '0.75rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.25rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: '220px' }}>
          <Search size={16} color="var(--text-muted)" />
          <input
            type="text"
            className="form-input"
            placeholder="Buscar por nombre..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ border: 'none', background: 'transparent', padding: '0.35rem 0.5rem' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <button
            onClick={() => setTypeFilter('all')}
            className={`btn ${typeFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
          >
            Todos ({totalFiles})
          </button>
          <button
            onClick={() => setTypeFilter('image')}
            className={`btn ${typeFilter === 'image' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
          >
            Imágenes ({imageFilesCount})
          </button>
          <button
            onClick={() => setTypeFilter('text')}
            className={`btn ${typeFilter === 'text' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
          >
            Texto ({textFilesCount})
          </button>
        </div>
      </div>

      {/* Files Grid */}
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
          Cargando archivos...
        </div>
      ) : filteredFiles.length === 0 ? (
        <div
          className="panel"
          style={{
            textAlign: 'center',
            padding: '3.5rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem'
          }}
        >
          <FolderArchive size={32} color="var(--text-muted)" />
          <h3 style={{ fontSize: '1.15rem' }}>No hay archivos disponibles</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            {searchQuery
              ? 'No se encontraron archivos que coincidan con la búsqueda.'
              : 'Sube un archivo o crea una nota de texto para almacenarla.'}
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            gap: '1rem'
          }}
        >
          {filteredFiles.map((file) => {
            const isImage = file.file_type.startsWith('image/');

            return (
              <div
                key={file.id}
                className="card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  padding: 0
                }}
              >
                {/* Thumbnail / Header */}
                <div
                  style={{
                    height: '110px',
                    backgroundColor: 'var(--bg-input)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    position: 'relative',
                    borderBottom: '1px solid var(--border-color)',
                    cursor: 'pointer'
                  }}
                  onClick={() => handleOpenViewer(file)}
                >
                  {isImage && (file.file_url_full || file.file_url) && (file.file_url_full || file.file_url).startsWith('http') ? (
                    <img
                      src={file.file_url_full || file.file_url}
                      alt={file.filename}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div>{getFileIcon(file.file_type, file.filename)}</div>
                  )}

                  <span
                    className="badge"
                    style={{
                      position: 'absolute',
                      top: '0.5rem',
                      right: '0.5rem',
                      backgroundColor: 'rgba(0,0,0,0.6)',
                      color: '#ffffff',
                      fontSize: '0.65rem'
                    }}
                  >
                    {file.file_type.split('/')[1] || file.file_type}
                  </span>
                </div>

                {/* Details */}
                <div style={{ padding: '0.85rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <h4
                      style={{
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        marginBottom: '0.25rem'
                      }}
                      title={file.filename}
                    >
                      {file.filename}
                    </h4>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        marginBottom: '0.65rem'
                      }}
                    >
                      <span>{formatFileSize(file.file_size)}</span>
                      <span>{new Date(file.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '0.4rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.65rem' }}>
                    <button
                      onClick={() => handleOpenViewer(file)}
                      className="btn btn-secondary"
                      style={{ flex: 1, fontSize: '0.75rem', padding: '0.35rem 0.5rem' }}
                    >
                      <Eye size={14} /> Ver
                    </button>
                    <button
                      onClick={() => setDeletingFileId(file.id)}
                      className="btn btn-danger btn-icon"
                      title="Eliminar archivo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload File Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Subir Archivo"
      >
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
          <button
            type="button"
            className={`btn ${uploadMode === 'file' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1, fontSize: '0.85rem' }}
            onClick={() => setUploadMode('file')}
          >
            Subir Archivo / Imagen
          </button>
          <button
            type="button"
            className={`btn ${uploadMode === 'text' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1, fontSize: '0.85rem' }}
            onClick={() => setUploadMode('text')}
          >
            Documento de Texto
          </button>
        </div>

        <form onSubmit={handleUploadSubmit}>
          {uploadMode === 'file' ? (
            <div>
              <div
                style={{
                  border: '1px dashed var(--c-dark-2)',
                  borderRadius: 'var(--radius-md)',
                  padding: '2rem 1.25rem',
                  textAlign: 'center',
                  backgroundColor: 'var(--bg-input)',
                  cursor: 'pointer',
                  marginBottom: '1.25rem'
                }}
                onClick={() => document.getElementById('file-upload-input')?.click()}
              >
                <UploadCloud size={36} color="var(--c-accent)" style={{ marginBottom: '0.5rem' }} />
                <h4 style={{ fontSize: '0.95rem', marginBottom: '0.2rem' }}>
                  {selectedFile ? selectedFile.name : 'Haz clic para seleccionar un archivo'}
                </h4>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                  Imágenes (.png, .jpg, .svg) o archivos de texto (.txt, .md, .pdf)
                </p>
                {selectedFile && (
                  <span className="badge badge-success" style={{ marginTop: '0.5rem' }}>
                    {formatFileSize(selectedFile.size)} • Listo
                  </span>
                )}
              </div>
              <input
                id="file-upload-input"
                type="file"
                style={{ display: 'none' }}
                onChange={handleFileSelect}
              />
            </div>
          ) : (
            <div>
              <div className="form-group">
                <label className="form-label">Nombre del Documento</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="ej. notas.txt"
                  value={customFileName}
                  onChange={(e) => setCustomFileName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Contenido</label>
                <textarea
                  className="form-input"
                  rows={5}
                  placeholder="Escribe el texto aquí..."
                  value={customTextContent}
                  onChange={(e) => setCustomTextContent(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsUploadModalOpen(false)}
              disabled={isUploading}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={isUploading}>
              {isUploading ? 'Subiendo...' : 'Guardar Archivo'}
            </button>
          </div>
        </form>
      </Modal>

      {/* File Viewer Modal */}
      <Modal
        isOpen={viewingFile !== null}
        onClose={() => setViewingFile(null)}
        title={viewingFile ? viewingFile.filename : 'Visualizador'}
        maxWidth="620px"
      >
        {viewingFile && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {viewingFile.file_type.startsWith('image/') ? (
              <div
                style={{
                  maxHeight: '360px',
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#000000',
                  border: '1px solid var(--border-color)'
                }}
              >
                <img
                  src={viewingFile.file_url_full || viewingFile.file_url}
                  alt={viewingFile.filename}
                  style={{ maxWidth: '100%', maxHeight: '360px', objectFit: 'contain' }}
                />
              </div>
            ) : (
              <div>
                <label className="form-label" style={{ marginBottom: '0.4rem', display: 'block' }}>
                  Contenido:
                </label>
                <div
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    fontFamily: 'monospace',
                    fontSize: '0.85rem',
                    whiteSpace: 'pre-wrap',
                    maxHeight: '280px',
                    overflowY: 'auto',
                    color: 'var(--text-primary)',
                    lineHeight: 1.5
                  }}
                >
                  {isLoadingContent ? 'Cargando contenido...' : textContent || viewingFile.file_url}
                </div>
              </div>
            )}

            {/* Metadata Table */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '0.65rem',
                fontSize: '0.8rem',
                backgroundColor: 'var(--bg-input)',
                padding: '0.75rem 0.85rem',
                borderRadius: 'var(--radius-md)'
              }}
            >
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Tipo: </span>
                <span style={{ fontWeight: 600 }}>{viewingFile.file_type}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Tamaño: </span>
                <span style={{ fontWeight: 600 }}>{formatFileSize(viewingFile.file_size)}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Fecha: </span>
                <span style={{ fontWeight: 600 }}>{new Date(viewingFile.created_at).toLocaleString()}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>ID: </span>
                <span style={{ fontWeight: 600 }}>#{viewingFile.id}</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
              {(viewingFile.file_url_full || viewingFile.file_url) && (viewingFile.file_url_full || viewingFile.file_url).startsWith('http') && (
                <a
                  href={viewingFile.file_url_full || viewingFile.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.8rem' }}
                >
                  <ExternalLink size={14} /> Abrir Enlace
                </a>
              )}
              <button className="btn btn-primary" onClick={() => setViewingFile(null)} style={{ fontSize: '0.85rem' }}>
                Cerrar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deletingFileId !== null}
        onClose={() => setDeletingFileId(null)}
        title="Confirmar Eliminación"
        maxWidth="400px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: '#f87171' }}>
            <AlertCircle size={24} />
            <span style={{ fontWeight: 600 }}>¿Deseas eliminar este archivo?</span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Esta acción no se puede deshacer.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '0.5rem' }}>
            <button className="btn btn-secondary" onClick={() => setDeletingFileId(null)}>
              Cancelar
            </button>
            <button
              className="btn btn-danger"
              onClick={() => deletingFileId && handleDeleteFile(deletingFileId)}
            >
              Eliminar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
