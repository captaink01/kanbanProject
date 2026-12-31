import { write } from '../storage';
import axios from 'axios';
const api = axios.create({ baseURL: '/api', timeout: 65000 });
let accessToken;
let refreshing;
export function setToken(value) {
  accessToken = value;
}
export function restore() {
  if (!refreshing) {
    refreshing = api
      .post('/refresh-token')
      .then(({ data }) => {
        setToken(data.accessToken);
        return data.user;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = 'Bearer ' + accessToken;
  return config;
});
api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const config = error.config;
    if (
      !config ||
      (!config.url.startsWith('/projects') && !config.url.startsWith('/lists')) ||
      error.response?.status !== 401 ||
      config.retried
    )
      throw error;
    config.retried = true;
    try {
      if (config.headers.Authorization === 'Bearer ' + accessToken || !accessToken) await restore();
    } catch (err) {
      if (err.response?.status === 401) {
        write('daymark.session', null);
        setToken(null);
        location.replace('/login');
      }
      throw err;
    }
    return api(config);
  },
);
export default api;
