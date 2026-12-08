// A level taller than the screen (M15, the hill): pure helpers, unit-tested. The camera leads up while the cat climbs
// and down while it falls; the background layers sink as the camera rises.

/** What the camera needs to know about the cat. */
export interface LeadView
{
    climbing: boolean;
    onGround: boolean;
    vy: number;                 // px/s, down positive
}

/** How the camera leads vertically (CAMERA.TALL). */
export interface LeadTuning
{
    REST_UP_PX: number;         // on the ground: a little more above the cat than below (the way goes up)
    CLIMB_UP_PX: number;        // climbing or rising: more above
    FALL_DOWN_PX: number;       // falling fast: more below
    FALL_SPEED: number;         // px/s down from which the cat counts as falling
    RISE_SPEED: number;         // px/s up from which the cat counts as rising
}

/**
 * How far above the cat (px, negative = below) the camera should centre. Phaser subtracts the follow offset from the
 * target, so this is the follow offset's y as it is.
 */
export function verticalLead (cat: LeadView, t: LeadTuning): number
{
    if (cat.climbing) return t.CLIMB_UP_PX;
    if (!cat.onGround && cat.vy >= t.FALL_SPEED) return -t.FALL_DOWN_PX;
    if (!cat.onGround && cat.vy <= -t.RISE_SPEED) return t.CLIMB_UP_PX;
    return t.REST_UP_PX;
}

/**
 * How far down (px, whole) a background layer sits on the screen with the camera at `scrollY`: 0 at the level's bottom
 * (`maxScrollY`, where the layers sit as in any level), sinking by `factorY` of the climb above it.
 */
export function layerOffsetY (scrollY: number, maxScrollY: number, factorY: number): number
{
    if (maxScrollY <= 0 || factorY <= 0) return 0;
    const climb = Math.min(maxScrollY, Math.max(0, maxScrollY - scrollY));
    return Math.round(climb * factorY);
}
