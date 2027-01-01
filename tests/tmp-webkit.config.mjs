import base from './webkit.config.mjs';
export default { ...base, retries: 0, reporter: [['list']], webServer: { ...base.webServer, command: 'node tmp-serve.mjs' } };
