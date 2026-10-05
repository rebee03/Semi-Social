import { User, Task, FileItem, ServerHealth } from '../types';

const STORAGE_API_KEY = 'taskflow_custom_api_url';
const STORAGE_APIM_KEY = 'taskflow_custom_apim_url';

export const getBaseApiUrl = (): string => {
  const customUrl = localStorage.getItem(STORAGE_API_KEY);
  if (customUrl && customUrl.trim() !== '') {
    return customUrl.trim().replace(/\/+$/, '');
  }
  return ((import.meta as any).env?.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
};

export const getApimUrl = (): string => {
  const customApim = localStorage.getItem(STORAGE_APIM_KEY);
  if (customApim && customApim.trim() !== '') {
    return customApim.trim().replace(/\/+$/, '');
  }
  return ((import.meta as any).env?.VITE_APIM_URL || 'https://apim-taskflow-g12.azure-api.net').replace(/\/+$/, '');
};

export const setBaseApiUrl = (url: string): void => {
  if (!url || url.trim() === '') {
    localStorage.removeItem(STORAGE_API_KEY);
  } else {
    localStorage.setItem(STORAGE_API_KEY, url.trim().replace(/\/+$/, ''));
  }
};

export const setApimUrl = (url: string): void => {
  if (!url || url.trim() === '') {
    localStorage.removeItem(STORAGE_APIM_KEY);
  } else {
    localStorage.setItem(STORAGE_APIM_KEY, url.trim().replace(/\/+$/, ''));
  }
};


const handleResponse = async <T>(response: Response): Promise<T> => {
  const contentType = response.headers.get('content-type');
  let data: any;

  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    const errorMessage = data?.error || data?.details || data?.message || `Error HTTP ${response.status}`;
    throw new Error(errorMessage);
  }

  return data as T;
};

// 1. Health Check
export const checkServerHealth = async (overrideUrl?: string): Promise<ServerHealth> => {
  const baseUrl = overrideUrl ? overrideUrl.replace(/\/+$/, '') : getBaseApiUrl();
  const res = await fetch(`${baseUrl}/health`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' }
  });
  return handleResponse<ServerHealth>(res);
};

// 2. Authentication & Profile
export const registerUser = async (formDataOrJson: FormData | object): Promise<{ message: string; user: User }> => {
  const baseUrl = getBaseApiUrl();
  const isFormData = formDataOrJson instanceof FormData;

  const res = await fetch(`${baseUrl}/register`, {
    method: 'POST',
    headers: isFormData ? {} : { 'Content-Type': 'application/json' },
    body: isFormData ? formDataOrJson : JSON.stringify(formDataOrJson)
  });

  return handleResponse<{ message: string; user: User }>(res);
};

export const loginUser = async (credentials: { username?: string; email?: string; password: string }): Promise<{ message: string; user: User }> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials)
  });

  return handleResponse<{ message: string; user: User }>(res);
};

export const fetchProfile = async (userId: number): Promise<User> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/profile?userId=${userId}`, {
    method: 'GET',
    headers: {
      'x-user-id': String(userId),
      'Accept': 'application/json'
    }
  });

  return handleResponse<User>(res);
};

export const updateUserProfile = async (formDataOrJson: FormData | object, userId: number): Promise<{ message: string; user: User }> => {
  const baseUrl = getBaseApiUrl();
  const isFormData = formDataOrJson instanceof FormData;

  const res = await fetch(`${baseUrl}/profile`, {
    method: 'PUT',
    headers: isFormData ? { 'x-user-id': String(userId) } : { 'Content-Type': 'application/json', 'x-user-id': String(userId) },
    body: isFormData ? formDataOrJson : JSON.stringify({ ...formDataOrJson, userId })
  });

  return handleResponse<{ message: string; user: User }>(res);
};

// 3. Tasks (TaskFlow)
export const fetchTasks = async (userId: number, completed?: boolean): Promise<Task[]> => {
  const baseUrl = getBaseApiUrl();
  let url = `${baseUrl}/tasks?userId=${userId}`;
  if (completed !== undefined) {
    url += `&completed=${completed}`;
  }

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'x-user-id': String(userId),
      'Accept': 'application/json'
    }
  });

  return handleResponse<Task[]>(res);
};

export const createTask = async (data: { userId: number; title: string; description?: string; completed?: boolean; created_at?: string }): Promise<{ message: string; task: Task }> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': String(data.userId)
    },
    body: JSON.stringify(data)
  });

  return handleResponse<{ message: string; task: Task }>(res);
};

export const updateTask = async (id: number, data: { userId: number; title?: string; description?: string; completed?: boolean }): Promise<{ message: string; task: Task }> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/tasks/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': String(data.userId)
    },
    body: JSON.stringify(data)
  });

  return handleResponse<{ message: string; task: Task }>(res);
};

export const toggleTaskCompleted = async (id: number, userId: number, completed?: boolean): Promise<{ message: string; task: Task }> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/tasks/${id}/complete`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': String(userId)
    },
    body: JSON.stringify({ userId, completed })
  });

  return handleResponse<{ message: string; task: Task }>(res);
};

export const deleteTask = async (id: number, userId: number): Promise<{ message: string; id: number }> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/tasks/${id}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': String(userId)
    },
    body: JSON.stringify({ userId })
  });

  return handleResponse<{ message: string; id: number }>(res);
};

// 4. Files (CloudDrive)
export const fetchFiles = async (userId: number): Promise<FileItem[]> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/files?userId=${userId}`, {
    method: 'GET',
    headers: {
      'x-user-id': String(userId),
      'Accept': 'application/json'
    }
  });

  return handleResponse<FileItem[]>(res);
};

export const fetchFileContent = async (id: number, userId: number): Promise<FileItem> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/files/${id}/content?userId=${userId}`, {
    method: 'GET',
    headers: {
      'x-user-id': String(userId),
      'Accept': 'application/json'
    }
  });

  return handleResponse<FileItem>(res);
};

export const uploadFile = async (formDataOrJson: FormData | object, userId: number): Promise<{ message: string; file: FileItem }> => {
  const baseUrl = getBaseApiUrl();
  const isFormData = formDataOrJson instanceof FormData;

  const res = await fetch(`${baseUrl}/files`, {
    method: 'POST',
    headers: isFormData ? { 'x-user-id': String(userId) } : { 'Content-Type': 'application/json', 'x-user-id': String(userId) },
    body: isFormData ? formDataOrJson : JSON.stringify({ ...formDataOrJson, userId })
  });

  return handleResponse<{ message: string; file: FileItem }>(res);
};

export const uploadFileViaServerlessAPIM = async (
  options: { isImage: boolean; file?: File | null; filename?: string; content?: string; userId: number }
): Promise<{ message: string; file: FileItem }> => {
  const apimBase = getApimUrl().replace(/\/+$/, '');
  const isImage = options.isImage;
  const actionPath = isImage ? 'upload-image' : 'upload-text';

  // Candidate APIM endpoints (using Azure APIM suffix func-taskflow-g12)
  const cleanBase = apimBase.replace(/\/+$/, '');
  const candidateUrls = [
    cleanBase.endsWith('func-taskflow-g12') ? `${cleanBase}/${actionPath}` : `${cleanBase}/func-taskflow-g12/${actionPath}`,
    cleanBase.endsWith('func-taskflow-g12') ? `${cleanBase}/api/${actionPath}` : `${cleanBase}/func-taskflow-g12/api/${actionPath}`,
    `${cleanBase}/${actionPath}`,
    `${cleanBase}/files/${actionPath}`,
    `${cleanBase}/api/${actionPath}`
  ];

  let uploadResult: { url: string; filename: string; file_type?: string; file_size?: number } | null = null;
  let lastError: any = null;

  for (const url of candidateUrls) {
    try {
      if (options.file) {
        const fd = new FormData();
        fd.append('file', options.file);
        const res = await fetch(url, {
          method: 'POST',
          body: fd
        });
        if (res.ok) {
          uploadResult = await res.json();
          break;
        } else if (res.status !== 404) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || errData.error || `HTTP error ${res.status}`);
        }
      } else {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: options.filename || 'document.txt',
            content: options.content || ''
          })
        });
        if (res.ok) {
          uploadResult = await res.json();
          break;
        } else if (res.status !== 404) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || errData.error || `HTTP error ${res.status}`);
        }
      }
    } catch (err: any) {
      lastError = err;
    }
  }

  if (!uploadResult) {
    throw lastError || new Error('No se pudo subir el archivo a través de APIM/Azure Functions');
  }

  // Register in PostgreSQL via Load Balancer
  const dbPayload = {
    userId: options.userId,
    filename: uploadResult.filename || options.filename || 'document.txt',
    file_type: uploadResult.file_type || (isImage ? 'image/jpeg' : 'text/plain'),
    file_size: uploadResult.file_size || (options.file ? options.file.size : options.content?.length || 0),
    file_url: uploadResult.url
  };

  return uploadFile(dbPayload, options.userId);
};

export const deleteFile = async (id: number, userId: number): Promise<{ message: string; id: number }> => {
  const baseUrl = getBaseApiUrl();
  const res = await fetch(`${baseUrl}/files/${id}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': String(userId)
    },
    body: JSON.stringify({ userId })
  });

  return handleResponse<{ message: string; id: number }>(res);
};

