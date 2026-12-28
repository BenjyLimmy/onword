// What the browser knows of a module of this program that it cannot load: the error itself does not say in which file it is.

/** The file of this program that has this address. */
const fileOf = (url, base) => decodeURIComponent(url.replace(`${base}/rig/`, ''));

/**
 * Listens to a page from before it is loaded.
 * @returns {Promise<{ found: string[], end() }>} found: one text for each fault, with the file and the line
 */
export async function loadFaults(page, base) {
  const session = await page.context().newCDPSession(page);
  const found = [];
  const askedBy = new Map();
  const tell = ({ url, lineNumber }, what) => {
    const place = url ? `line ${lineNumber + 1} of ${fileOf(url, base)}: ` : '';
    found.push(`${place}${what}`);
  };
  session.on('Runtime.exceptionThrown', ({ exceptionDetails: fault }) => {
    const said = fault.exception?.description ?? fault.text;
    tell(fault, said.split('\n')[0]);
  });
  session.on('Network.requestWillBeSent', ({ requestId, initiator }) =>
    askedBy.set(requestId, initiator),
  );
  session.on('Network.responseReceived', ({ requestId, response }) => {
    const { status, url } = response;
    if (status === 404 && url.endsWith('.js'))
      tell(askedBy.get(requestId) ?? {}, `there is no file ${fileOf(url, base)}`);
  });
  await Promise.all([session.send('Runtime.enable'), session.send('Network.enable')]);
  return { found, end: () => session.detach() };
}

/** Why a script does not load. A worker does not say it, so the page loads the script once more. */
export async function whyNotLoaded({ page, base }, url) {
  const faults = await loadFaults(page, base);
  await page.addScriptTag({ type: 'module', url }).catch(() => {});
  await faults.end();
  return faults.found.join('; ') || 'the browser gives no reason';
}
