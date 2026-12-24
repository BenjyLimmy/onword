// The size of a frame. A film with captions has a strip below its picture, and the picture stays as it is.

export const WIDTH = 1920;
export const PICTURE_ROWS = 1080;
/** With them the frame is 4 to 3. */
export const STRIP_ROWS = 360;

export const rowsOf = (hasCaptions) => PICTURE_ROWS + (hasCaptions ? STRIP_ROWS : 0);
