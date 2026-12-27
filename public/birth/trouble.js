// Says what went wrong and what to do about it, in place of the picture.
export function showFault(e, canvas) {
  const $ = (id) => document.getElementById(id);
  if (e.kind === 'picture' && canvas.classList.contains('on')) return false;      // a slip in a picture that is already there is only noted in the console
  const ua = navigator.userAgent, chrome = /Chrome\//.test(ua), mac = /Mac/.test(ua), safari = !chrome && /Safari\//.test(ua), firefox = /Firefox\//.test(ua);
  const settings = chrome ? 'Turn on graphics acceleration under System in the settings of the browser, and start it again.' : 'Open this page in Chrome or Edge.';
  const [title, what] = {
    browser: ['This browser cannot draw this page', (safari && mac ? 'Safari can do it from macOS 26 on. On an older Mac, open this page in Chrome or Edge.' : firefox ? 'Bring Firefox up to date, or open this page in Chrome or Edge.' : 'Open this page in a current Chrome or Edge on a computer.') + ' It draws with WebGPU, which this browser does not have.'],
    address: ['This address is not secure', 'Browsers only let a page use the graphics chip over https. Open the same address with https in front.'],
    chip: ['The browser found no graphics chip to draw with', settings],
    refused: ['The graphics chip was refused to this page', `Close other tabs that draw a lot, and load this page again. If that does not help, ${settings[0].toLowerCase()}${settings.slice(1)}`],
    file: ['A part of this page did not arrive', 'Check the connection, and load the page again.'],
    lost: ['The graphics chip stopped answering', 'Load the page again. If it happens again, close other tabs that draw a lot.'],
    picture: ['The graphics chip could not make this picture', 'This is a fault in the page and not in your computer. The line below says what it was.'],
  }[e.kind] ?? ['Something in this page went wrong', 'This is a fault in the page and not in your computer. The line below says what it was.'];
  $('no').querySelector('h1').textContent = title; $('no-what').textContent = what;
  $('no-why').textContent = e.kind && e.message === e.kind ? '' : String(e.message).split('\n')[0].slice(0, 220);
  $('no').hidden = false; document.body.classList.add('failed'); return true;
}
