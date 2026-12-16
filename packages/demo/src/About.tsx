import "./about.css";

export function AboutScreen(props: { onBack: () => void }) {
  return (
    <main className="screen about">
      <div className="topbar">
        <button className="button secondary" onClick={props.onBack}>Back</button>
      </div>

      <h1>About this prototype</h1>
      <p className="about-lead">
        Alpha Tiles today is an Android app generator: each language community gets its own app,
        built in Android Studio from the Java code plus that language's word list, pictures and
        audio. This prototype runs the same games, from the same language files, in a web browser.
      </p>

      <h2>What you are looking at</h2>
      <p>
        The page that you came from is made of three separate parts. The games menu is a small
        demo app. When you open a door, the demo app shows a second web page inside itself, the
        Alpha Tiles player, and that page plays one game. The player reads everything it needs
        about the language from one file, the language bundle.
      </p>

      <div className="arch" role="img" aria-label="Diagram: the host app contains the player, which reads a language bundle. A converter makes the bundle from the Android language files.">
        <div className="arch-box arch-assets">
          <div className="arch-title">Android language files</div>
          <div className="arch-sub">the folder that a language team prepares. It never holds program code.</div>
          <ul>
            <li>aa_wordlist.txt, aa_gametiles.txt, aa_games.txt and the other tables</li>
            <li>word pictures and avatars</li>
            <li>word, tile and instruction audio</li>
            <li>fonts</li>
          </ul>
        </div>
        <div className="arch-convert">
          <span className="arch-vline" />
          <span><b>converter</b> runs once per language</span>
        </div>
        <div className="arch-box arch-bundle">
          <div className="arch-title">Language bundle</div>
          <div className="arch-sub">one file, for example engEnglish4.alphatiles</div>
          <ul>
            <li>the same tables, pictures, audio and fonts, packed into one file</li>
            <li>the converter repacks these files and does nothing else</li>
          </ul>
        </div>

        <div className="arch-feed">
          <span>the player loads the bundle</span>
          <span className="arch-hline" />
        </div>

        <div className="arch-box arch-host">
          <div className="arch-title">Host app</div>
          <div className="arch-sub">here: this demo. It could be an Android app, an iPhone app or a website.</div>
          <ul>
            <li>choosing a language and a player</li>
            <li>the doors menu</li>
            <li>saved points and progress</li>
          </ul>
          <div className="arch-messages">
            <div><b>Host tells the player</b> which bundle, which game, which level, and the points so far.</div>
            <div><b>Player tells the host</b> about right and wrong answers, new points, and "back to the menu".</div>
          </div>
          <div className="arch-box arch-player">
            <div className="arch-title">Alpha Tiles player</div>
            <div className="arch-sub">a web page shown inside the host app</div>
            <ul>
              <li>holds the code of the games, written in TypeScript</li>
              <li>plays the one game that the host asks for</li>
              <li>pictures, audio, points and the 12 trackers on screen</li>
            </ul>
          </div>
        </div>
      </div>

      <h2>Where the game code is</h2>
      <p>
        Nothing in this prototype converts Java, and a language folder has never contained Java.
        In the Android project, each game is a Java file (Thailand.java, Brazil.java and so on) in
        the Alpha Tiles code repository, which is the same for every language. Building an app
        compiles that Java together with one language's folder.
      </p>
      <p>
        For this prototype, each of the six games was rewritten once in TypeScript, with the Java
        file as the specification of what the game does. That TypeScript is part of the player. It
        reaches a phone or a computer as part of the player's web page, in the same way that the
        Java reaches a phone as part of the Android app. The converter in the diagram handles only
        the language folder.
      </p>
      <table className="about-table">
        <thead>
          <tr><th></th><th>Android app today</th><th>This prototype</th></tr>
        </thead>
        <tbody>
          <tr>
            <th>Code of the games</th>
            <td>Java, in the Alpha Tiles code repository</td>
            <td>TypeScript, in the player, rewritten game by game from that Java</td>
          </tr>
          <tr>
            <th>A language</th>
            <td>a folder of tables, pictures, audio and fonts</td>
            <td>the same folder, packed into one bundle file by the converter</td>
          </tr>
          <tr>
            <th>How the two meet</th>
            <td>a build in Android Studio compiles them into one app for that language</td>
            <td>the player opens the bundle when it starts, so no build is needed</td>
          </tr>
          <tr>
            <th>What a new game needs</th>
            <td>a new Java file, then a rebuild of every language's app</td>
            <td>a new TypeScript game in the player, which every bundle can then use</td>
          </tr>
        </tbody>
      </table>

      <h2>Why this matters if you know Alpha Tiles as an Android app</h2>
      <dl className="about-points">
        <dt>The games can run wherever a web browser runs</dt>
        <dd>
          The Android app runs on Android phones and tablets. A web page can also run on an
          iPhone, a Chromebook, a Windows or Mac computer, and inside an Android app. The player is
          a web page, so one copy of the games can serve all of them.
        </dd>

        <dt>A language becomes a file</dt>
        <dd>
          Today, adding a language means building and publishing another Android app. Here the
          player is the same for every language, and the language is a bundle that the player
          opens. English and Meꞌphaa in this demo are two bundles played by one player. The button
          "Open an Alpha Tiles language folder" on the first page converts an existing Android
          language folder in your browser and plays it, with no build step.
        </dd>

        <dt>The language files stay as they are</dt>
        <dd>
          The bundle is made from the folder that language teams already prepare for the Android
          build. The tables keep their columns and the game settings keep their meaning, so door
          12 of a language is the same game at the same level in both places.
        </dd>

        <dt>It can work offline</dt>
        <dd>
          A bundle is a single file that holds data and no code. An app can ship with it, download
          it once, or receive it from another device, and then play with no connection.
        </dd>

        <dt>Other apps can include the games</dt>
        <dd>
          The player plays one game and reports what happened. Everything around the game belongs
          to the app that hosts it. So a team could rebuild the Alpha Tiles app as it is today
          around the player, or put a few games inside a reading app or a web page, each with its
          own menu, look and way of tracking progress.
        </dd>

        <dt>A fix to a game reaches every language at once</dt>
        <dd>
          The game rules live in the player and the language lives in the bundle. A corrected
          player works with every existing bundle, with no language rebuilt.
        </dd>
      </dl>

      <h2>What this prototype covers</h2>
      <ul className="about-list">
        <li>
          Six of the 17 games: Thailand, Brazil, Colombia, Peru, Mexico and China, at every level
          that the two sample languages use. Thailand alone is more than half of the doors.
        </li>
        <li>Two sample languages from the public Alpha Tiles language assets: English and Meꞌphaa.</li>
        <li>Tile games and syllable games, the points, and the 12 trackers for each door.</li>
        <li>Dimmed doors are the games that the player does not have yet.</li>
      </ul>

      <h2>What it does not show yet</h2>
      <ul className="about-list">
        <li>
          Nobody has yet played it side by side with the Android app. The rules were ported from
          the Java source, so differences in look, timing and details are to be expected.
        </li>
        <li>The other 11 games, the celebration after 12 trackers, and right-to-left layouts.</li>
        <li>The About, Share and Resources screens of the Android app.</li>
        <li>An app for phones built around the player. This demo is a web page.</li>
      </ul>
    </main>
  );
}
