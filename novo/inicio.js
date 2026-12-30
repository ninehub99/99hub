if (HUB_CONFIG.url) HUB(document.getElementById('app'), apiSupabase(HUB_CONFIG)); else document.getElementById('app').textContent = 'Falta preencher o arquivo config.js.';
if ('serviceWorker' in navigator && location.protocol == 'https:' || location.hostname == 'localhost') navigator.serviceWorker.register('sw.js');
