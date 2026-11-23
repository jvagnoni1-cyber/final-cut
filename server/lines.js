// THE PROJECTIONIST — host voice lines. Original writing.
// {name} {names} {n} {count} {topic} {title} are filled in at runtime.
// Every line is subtitled on screen; optional browser speech synthesis can read them.

export const LINES = {
  lobby: [
    'Come in, come in. Mind the sticky floor. Nobody knows what it is. Nobody asks.',
    'Tonight\'s feature is you. Let\'s hope it isn\'t straight-to-video.',
    'Please find a seat. The exits are... decorative.',
    'Ah, fresh audience. The last lot were wonderful. I still have some of them.',
    'Phones out, please. For once, you\'ll need them.',
  ],
  join: [
    '{name} has entered the building. The building has noticed.',
    'Welcome, {name}. Your seat has been warm for some time.',
    '{name}! I\'ve read your reviews. Mixed.',
    'Ah, {name}. Popcorn? No? You will.',
    '{name} arrives. The usher looks concerned.',
    'Another one. Welcome, {name}. Don\'t touch the curtain.',
    '{name}. I knew your face would look good on a big screen. Or a poster. A wanted poster.',
  ],
  intro: [
    'Good evening. I am the Projectionist. I have been running this cinema for one hundred and twelve years. Give or take.',
    'Tonight is the Final Screening. Only one of you will see the end credits from outside the building.',
    'Answer my questions well and you survive. Answer badly, and you\'ll be sent to the Cutting Room.',
    'If you\'re cut, don\'t panic. You simply become a ghost. Ghosts keep playing. Ghosts can come back. Ghosts get excellent seats.',
    'Lights down. Phones up. Roll film.',
  ],
  round: [
    'Reel {n}. Threading the projector... with trembling hands.',
    'Reel {n}. This one\'s been in the vault since 1974. It\'s a bit sticky.',
    'Reel {n}! Everyone hold still — the film is very nervous tonight.',
    'Reel {n}. If you smell burning, that\'s normal. Probably.',
    'Reel {n}. I spliced this one myself. With my teeth.',
  ],
  question: [
    'Here\'s your question. Eyes on the screen.',
    'Answer on your phones. I can see you thinking. It\'s adorable.',
    'An easy one. For me.',
    'Think carefully. Or don\'t. I enjoy both outcomes.',
    'The clock is running. So is something in the walls.',
  ],
  revealAll: [
    'All of you? ALL of you? Who\'s been studying?',
    'A perfect screening. Disgusting. Well done.',
    'Everyone got it. I\'ll have to make the next one meaner.',
  ],
  revealNone: [
    'Nobody. Not one. I\'m going to need a moment.',
    'Zero correct. This is a horror film now.',
    'Not a single soul. Well. There are a few souls. They\'re all wrong.',
  ],
  revealMost: [
    'Most of you got it. The rest of you — I\'ve made a note.',
    'A strong majority. The minority should check behind their seats.',
    'Well done, most of you. Some of you are now "at risk", which sounds medical but is worse.',
  ],
  revealFew: [
    'Only a handful got that. The rest, please report to my clipboard.',
    'Ooh. That one bit. Several of you are now at risk.',
    'A few heroes. A lot of future ghosts.',
  ],
  revealOne: [
    'Only {name} got it! Somebody give {name} a tiny statue.',
    'One correct answer. {name}, you are insufferable. I respect it.',
  ],
  challenge: [
    'Those of you at risk, step into the Cutting Room. Everyone else — play anyway. Bonus points for the living. Fragments for the dead.',
    'To the Cutting Room! If you\'re at risk, your survival depends on this. If you\'re safe, show off.',
    'Challenge time. Vulnerable contestants: do well, or do ghost.',
  ],
  noRisk: [
    'Nobody\'s at risk this time. How disappointing. Play anyway — I need the points to mean something.',
  ],
  cutOne: [
    '{name}, you\'ve been cut. The cutting-room floor is very comfortable. Lots of company.',
    '{name} has been edited out of the picture. A bold choice by the director.',
    'Goodbye, {name}. We\'ll always have the deleted scenes.',
    '{name} is now a ghost. Ghosts still answer questions. Ghosts can still win. Ghosts are just... see-through.',
  ],
  cutMany: [
    '{count} contestants have been cut. The editor was in a mood.',
    'Snip, snip, snip. {names}. Off to the cutting-room floor with you.',
    '{count} new ghosts! Do try to stay out of the shot.',
  ],
  cutNone: [
    'Nobody cut! Everyone at risk survived. I\'m furious, and also a bit proud.',
    'A clean edit. Everybody lives. For now.',
  ],
  revive: [
    '{name} has collected enough reel fragments to splice themselves back in! Welcome back to the living, {name}.',
    'Wait — {name} is back! Somebody found the missing footage.',
    'Rise, {name}. The audience demanded a sequel.',
  ],
  twist: {
    DOUBLE_FEATURE: ['DOUBLE FEATURE! The next two questions are linked — and worth double points.'],
    DIRECTORS_CUT: ['DIRECTOR\'S CUT! {name}, you are now the director. Choose the next reel. One is harder. Guess which.'],
    SECOND_TAKE: ['SECOND TAKE! This round, anyone about to be cut gets one more chance to save themselves.'],
    SILENT_FILM: ['SILENT FILM! The sound is gone. Read the image. No talking. I mean it. Shhh.'],
    PLOT_TWIST: ['PLOT TWIST! The rules for this round\'s challenge have changed.'],
  },
  plot: {
    ALL_AT_RISK: 'EVERYONE IS AT RISK. Every living contestant plays for their life this challenge.',
    GHOST_WRITERS: 'GHOST WRITERS. Any ghost who scores 80% or more in this challenge comes back to life.',
    MERCY_EDIT: 'MERCY EDIT. I\'m feeling generous: only the single worst at-risk take gets cut.',
  },
  directorPick: [
    '{name} chose the {topic} reel. Was it the hard one? Let\'s find out.',
  ],
  secondTake: [
    'Second take! {names} — get this right and you stay in the picture.',
  ],
  results: [
    'Here\'s how the credits are shaping up.',
    'The leaderboard. Some of these names will be on headstones. Fake ones. Made of cardboard.',
    'Current standings. Remember: the living escape first, but ghosts drift faster.',
  ],
  finaleIntro: [
    'This is it. THE FINAL SCREENING. Everyone — living and dead — race for the exit.',
    'Pick every answer that fits the category. Each correct pick moves you one step closer to the exit.',
    'Pick a wrong one and you stay where you are. The leader is in my spotlight — they must be PERFECT to move.',
    'Ghosts drift one extra step whenever they score. Nobody is out of this yet.',
    'First to the exit wins. Run.',
  ],
  finaleLead: [
    '{name} takes the lead! The spotlight swings their way.',
    'New leader: {name}. Enjoy the spotlight. It burns.',
  ],
  finaleClose: [
    '{name} can see the exit sign. It\'s flickering. So is my patience.',
    '{name} is one good answer away from freedom.',
  ],
  finaleStall: [
    'The leader stumbled in the spotlight! The pack closes in.',
    'Not perfect, so not moving. The spotlight is cruel like that.',
  ],
  winner: [
    '{name} escapes the cinema! The doors swing open. Fresh air. Daylight. Parking fees.',
    'And {name} walks out into the night. The rest of you... can stay for the sequel.',
  ],
  pause: ['Intermission. Please enjoy the lobby music. It\'s been playing since 1987.'],
  resume: ['And we\'re back. Nobody move. Especially you.'],
};

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
export function fill(line, vars = {}) {
  return line.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
}
