import request from './request';

export function fetchServerNodes(signal) {
  return request({
    url: '/user/server/fetch',
    method: 'get',
    signal
  }).then(response => {
    if (response && typeof response === 'object') return response;
    throw new Error('Invalid response format');
  });
}
