async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  async health() {
    return request('/api/health');
  },

  async getInspections() {
    const data = await request('/api/inspections');
    return data.inspections || [];
  },

  async createInspection(payload) {
    const data = await request('/api/inspections', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.inspection;
  },

  async updateInspection(id, payload) {
    const data = await request(`/api/inspections/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return data.inspection;
  },

  async deleteInspection(id) {
    return request(`/api/inspections/${id}`, { method: 'DELETE' });
  },

  async resetSampleData() {
    return request('/api/inspections/reset-sample', { method: 'POST', body: '{}' });
  },

  async clearAllInspections() {
    return request('/api/inspections/clear-all', { method: 'DELETE' });
  },

  async getEvents() {
    const data = await request('/api/events');
    return data.events || [];
  },

  async postEvent(payload) {
    const data = await request('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.event;
  },

  async getPorts() {
    const data = await request('/api/ports');
    return data.ports || [];
  },

  async getLogs() {
    const data = await request('/api/logs');
    return data.logs || [];
  },

  async addLog(level, message) {
    const data = await request('/api/logs', {
      method: 'POST',
      body: JSON.stringify({ level, message }),
    });
    return data.log;
  },

  async getSettings() {
    const data = await request('/api/settings');
    return data.settings || {};
  },

  async saveSettings(settings) {
    return request('/api/settings', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
  },
};
