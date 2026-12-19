// The page's audio session (2026-12-19). On an iPhone, Web Audio follows the ringer: with the silent switch on, the game
// made no sound at all. Safari 17+ has `navigator.audioSession`; its type 'playback' makes the page play like a video,
// switch or not. Browsers without it (Chrome, Firefox, older Safari) are left as they are.

/** The part of `navigator` this needs (injected, so it can be tested in Node). */
export interface AudioSessionHost
{
    audioSession?: { type: string };
}

/** Sets the audio session's type where the browser has one; true when it did. */
export function setAudioSession (host: AudioSessionHost | undefined, type: string): boolean
{
    const session = host?.audioSession;
    if (!session) return false;
    try {
        session.type = type;
        return session.type === type;
    } catch {
        return false;           // a browser that refuses the type: keep its default
    }
}
