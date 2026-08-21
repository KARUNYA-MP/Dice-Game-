import { useState, useEffect } from "react";
import "./App.css";

function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [gameStarted, setGameStarted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [numPlayers, setNumPlayers] = useState(2);
  const [targetScore, setTargetScore] = useState(50);
  const [playerScores, setPlayerScores] = useState([]);
  const [rollHistory, setRollHistory] = useState([]);
  
  const [dice, setDice] = useState(1);
  const [currentPlayer, setCurrentPlayer] = useState(1);
  const [winner, setWinner] = useState("");
  const [rolling, setRolling] = useState(false);

  // New Features State
  const [playerShields, setPlayerShields] = useState([]);
  const [playerStreaks, setPlayerStreaks] = useState([]);
  const [playerOpened, setPlayerOpened] = useState([]);
  const [activeEvent, setActiveEvent] = useState(null);
  const [popupMessage, setPopupMessage] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 3500); // 3.5 seconds splash screen
    return () => clearTimeout(timer);
  }, []);

  const handleSetupComplete = () => {
    setShowRules(true);
  };

  const acceptRulesAndStart = () => {
    setPlayerScores(Array(numPlayers).fill(0));
    setPlayerShields(Array(numPlayers).fill(false));
    setPlayerStreaks(Array(numPlayers).fill(0));
    setPlayerOpened(Array(numPlayers).fill(false));
    setActiveEvent(null);
    setPopupMessage(null);
    setRollHistory([]);
    setGameStarted(true);
    setShowRules(false);
    setCurrentPlayer(1);
    setWinner("");
    setDice(1);
    setRolling(false);
  };

  const showPopup = (text, type = "neutral") => {
    setPopupMessage({ text, type });
    setTimeout(() => setPopupMessage(null), 2000);
  };

  const rollDice = () => {
    if (rolling || winner || activeEvent?.type === 'select_target') return;

    setRolling(true);

    setTimeout(() => {
      const randomNumber = Math.floor(Math.random() * 6) + 1;
      setDice(randomNumber);

      let newScores = [...playerScores];
      let newShields = [...playerShields];
      let newStreaks = [...playerStreaks];
      let newOpened = [...playerOpened];
      let currentScore = newScores[currentPlayer - 1];
      let isOpened = newOpened[currentPlayer - 1];
      let pointsToAdd = randomNumber;
      let historyText = `Player ${currentPlayer} rolled ${randomNumber}`;
      let nextPlayer = (currentPlayer % numPlayers) + 1;
      let waitEvent = null;

      if (!isOpened) {
        if (randomNumber === 1 || randomNumber === 6) {
          newOpened[currentPlayer - 1] = true;
          historyText += " - Opened Game! 🎉";
          showPopup("Opened! 🎉", "bonus");
          pointsToAdd = randomNumber;
        } else {
          historyText += " (Needs 1 or 6 to start)";
          pointsToAdd = 0;
        }
      } else {
        // Handle Random Challenge
        if (activeEvent?.type === 'challenge') {
          const isEven = randomNumber % 2 === 0;
          if (activeEvent.challenge === 'even') {
            if (isEven) {
              pointsToAdd += 5;
              historyText += " (Challenge Passed: +5)";
              showPopup("+5 Challenge Won!", "bonus");
            } else {
              pointsToAdd -= 3;
              historyText += " (Challenge Failed: -3)";
              showPopup("-3 Challenge Failed", "penalty");
            }
          }
          setActiveEvent(null);
        }

        // Combo/Streak Logic
        if (randomNumber >= 5) {
          newStreaks[currentPlayer - 1] += 1;
          if (newStreaks[currentPlayer - 1] === 2) {
            pointsToAdd += 5;
            historyText += " 🔥 Combo Bonus! (+5)";
            showPopup("🔥 COMBO +5!", "bonus");
            newStreaks[currentPlayer - 1] = 0; // Reset streak
          }
        } else {
          newStreaks[currentPlayer - 1] = 0; // Break streak
        }

        if (randomNumber === 1) {
          const hasLuckyBonus = Math.random() > 0.5; // 50% chance
          if (hasLuckyBonus) {
            historyText += " - penalty, -5 points - lucky bonus +5";
            pointsToAdd = 0; // -5 penalty + 5 bonus = 0 net change
          } else {
            if (newShields[currentPlayer - 1]) {
               historyText += " - rolled 1, blocked by Shield!";
               newShields[currentPlayer - 1] = false;
               pointsToAdd = 0;
               showPopup("🛡️ Shield Used!", "bonus");
            } else {
               historyText += " - penalty, -5 points";
               pointsToAdd -= 5;
            }
          }
        }

        // Check Mystery Box (15% chance) or Random Challenge (10% chance)
        // Make sure we only trigger one event at most per roll
        if (!waitEvent && Math.random() < 0.15) {
           // Mystery Box
           const boxOptions = ['+10', '-5', 'shield', 'swap', 'attack'];
           const boxResult = boxOptions[Math.floor(Math.random() * boxOptions.length)];
           historyText += ` 🎁 [Box: ${boxResult}]`;
           
           if (boxResult === '+10') {
             pointsToAdd += 10;
             showPopup("🎁 +10 Points!", "bonus");
           } else if (boxResult === '-5') {
             if (newShields[currentPlayer - 1]) {
               historyText += " (Box -5 Blocked!)";
               newShields[currentPlayer - 1] = false;
               showPopup("🛡️ Box -5 Blocked!", "bonus");
             } else {
               pointsToAdd -= 5;
               showPopup("🎁 -5 Points!", "penalty");
             }
           } else if (boxResult === 'shield') {
             newShields[currentPlayer - 1] = true;
             showPopup("🛡️ Shield Gained!", "bonus");
           } else if (boxResult === 'swap') {
             waitEvent = { type: 'select_target', action: 'swap', source: currentPlayer };
             showPopup("🎁 Swap Target!", "neutral");
           } else if (boxResult === 'attack') {
             waitEvent = { type: 'select_target', action: 'attack', source: currentPlayer };
             showPopup("🎁 Attack Target!", "neutral");
           }
        } else if (!waitEvent && activeEvent === null && Math.random() < 0.10) {
           // Random Challenge
           waitEvent = { type: 'challenge', challenge: 'even' };
           showPopup("🎯 Roll Even Next!", "neutral");
           historyText += " 🎯 [Challenge: Roll Even Next Turn]";
        }
      }

      let newScore = currentScore + pointsToAdd;
      
      // Prevent negative scores
      if (newScore < 0) newScore = 0;

      // Handle "Race to exactly targetScore" rule
      if (newScore > targetScore) {
        historyText += ` (exceeded ${targetScore}, no change)`;
        newScore = currentScore;
      }

      newScores[currentPlayer - 1] = newScore;
      setPlayerScores(newScores);
      setPlayerShields(newShields);
      setPlayerStreaks(newStreaks);
      setPlayerOpened(newOpened);
      
      const newHistory = [historyText, ...rollHistory];
      setRollHistory(newHistory);

      if (newScore === targetScore) {
        setWinner(`Player ${currentPlayer}`);
        setActiveEvent(null);
      } else {
        if (waitEvent) {
          setActiveEvent(waitEvent);
        } else {
          setCurrentPlayer(nextPlayer);
        }
      }

      setRolling(false);
    }, 800);
  };

  const handleTargetSelect = (targetPlayerId) => {
    let newScores = [...playerScores];
    let newShields = [...playerShields];
    let historyText = "";

    if (activeEvent.action === 'attack') {
       if (newShields[targetPlayerId - 1]) {
          newShields[targetPlayerId - 1] = false;
          historyText = `Player ${activeEvent.source} attacked Player ${targetPlayerId}, but they used a Shield!`;
          showPopup("🛡️ Attack Blocked!", "bonus");
       } else {
          newScores[targetPlayerId - 1] -= 5;
          if (newScores[targetPlayerId - 1] < 0) newScores[targetPlayerId - 1] = 0;
          historyText = `Player ${activeEvent.source} attacked Player ${targetPlayerId} for -5 points!`;
          showPopup("⚔️ Attack Success!", "penalty");
       }
    } else if (activeEvent.action === 'swap') {
       const temp = newScores[activeEvent.source - 1];
       newScores[activeEvent.source - 1] = newScores[targetPlayerId - 1];
       newScores[targetPlayerId - 1] = temp;
       historyText = `Player ${activeEvent.source} swapped scores with Player ${targetPlayerId}!`;
       showPopup("🔄 Score Swapped!", "neutral");
    }

    setPlayerScores(newScores);
    setPlayerShields(newShields);
    setRollHistory([historyText, ...rollHistory]);
    setActiveEvent(null);
    setCurrentPlayer((currentPlayer % numPlayers) + 1);
  };

  const resetGame = () => {
    setPlayerScores(Array(numPlayers).fill(0));
    setPlayerShields(Array(numPlayers).fill(false));
    setPlayerStreaks(Array(numPlayers).fill(0));
    setPlayerOpened(Array(numPlayers).fill(false));
    setActiveEvent(null);
    setPopupMessage(null);
    setRollHistory([]);
    setDice(1);
    setCurrentPlayer(1);
    setWinner("");
    setRolling(false);
  };

  const backToSetup = () => {
    setGameStarted(false);
    setShowRules(false);
  };

  const getCardColorClass = (index) => {
    const colors = ["red", "teal", "green", "yellow", "purple", "orange"];
    return `${colors[index % colors.length]}-card`;
  };
  
  const getAvatarColorClass = (index) => {
    const colors = ["red", "teal", "green", "yellow", "purple", "orange"];
    return `${colors[index % colors.length]}-avatar`;
  };

  if (showSplash) {
    return (
      <div className="splash-screen">
        <div className="splash-scene">
          {/* Dice 1 (Left/Higher) */}
          <div className="splash-dice-container dice-1-container">
            <div className="splash-dice-cube dice-1">
              <div className="dice-face front"><span className="dot top-left"></span><span className="dot bottom-right"></span></div>
              <div className="dice-face back"><span className="dot top-left"></span><span className="dot top-right"></span><span className="dot center"></span><span className="dot bottom-left"></span><span className="dot bottom-right"></span></div>
              <div className="dice-face right"><span className="dot center"></span></div>
              <div className="dice-face left"><span className="dot top-left"></span><span className="dot top-right"></span><span className="dot bottom-left"></span><span className="dot bottom-right"></span><span className="dot middle-left"></span><span className="dot middle-right"></span></div>
              <div className="dice-face top"><span className="dot top-left"></span><span className="dot top-right"></span><span className="dot bottom-left"></span><span className="dot bottom-right"></span></div>
              <div className="dice-face bottom"><span className="dot top-left"></span><span className="dot center"></span><span className="dot bottom-right"></span></div>
            </div>
            <div className="splash-shadow shadow-1"></div>
          </div>

          {/* Dice 2 (Right/Lower) */}
          <div className="splash-dice-container dice-2-container">
            <div className="splash-dice-cube dice-2">
              <div className="dice-face front"><span className="dot top-left"></span><span className="dot top-right"></span><span className="dot center"></span><span className="dot bottom-left"></span><span className="dot bottom-right"></span></div>
              <div className="dice-face back"><span className="dot top-left"></span><span className="dot bottom-right"></span></div>
              <div className="dice-face right"><span className="dot top-left"></span><span className="dot center"></span><span className="dot bottom-right"></span></div>
              <div className="dice-face left"><span className="dot top-left"></span><span className="dot top-right"></span><span className="dot bottom-left"></span><span className="dot bottom-right"></span></div>
              <div className="dice-face top"><span className="dot top-left"></span><span className="dot bottom-right"></span></div>
              <div className="dice-face bottom"><span className="dot top-left"></span><span className="dot top-right"></span><span className="dot bottom-left"></span><span className="dot bottom-right"></span><span className="dot middle-left"></span><span className="dot middle-right"></span></div>
            </div>
            <div className="splash-shadow shadow-2"></div>
          </div>
        </div>
        <h1 className="splash-text">DICE BATTLE</h1>
      </div>
    );
  }

  if (!gameStarted && !showRules) {
    return (
      <div className="app fade-in-up">
        <div className="game-board setup-screen">
          <header className="game-header">
            <div className="logo-section">
              <img src="/logo.png" alt="Dice Logo" className="custom-logo" />
              <div className="title-section">
                <h1>DICE BATTLE</h1>
                <p>Game Setup</p>
              </div>
            </div>
          </header>
          
          <div className="setup-form">
            <div className="form-group">
              <label>Number of Players:</label>
              <select 
                value={numPlayers} 
                onChange={(e) => setNumPlayers(Number(e.target.value))}
              >
                {[2, 3, 4, 5, 6].map(n => (
                  <option key={n} value={n}>{n} Players</option>
                ))}
              </select>
            </div>
            
            <div className="form-group">
              <label>Target Score to Win:</label>
              <input 
                type="number" 
                value={targetScore} 
                onChange={(e) => setTargetScore(Number(e.target.value))}
                min="10"
                max="1000"
              />
            </div>

            <button className="start-btn" onClick={handleSetupComplete}>
              CONTINUE
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!gameStarted && showRules) {
    return (
      <div className="app fade-in-up">
        <div className="game-board setup-screen">
          <header className="game-header">
            <div className="logo-section">
              <img src="/logo.png" alt="Dice Logo" className="custom-logo" />
              <div className="title-section">
                <h1>DICE BATTLE</h1>
                <p>Game Rules</p>
              </div>
            </div>
          </header>
          
          <div className="rules-container">
            <h3>Read Before Playing</h3>
            <ul>
              <li><strong>🚀 Open Game:</strong> You MUST roll a 1 or 6 to start your score. Until then, your score won't increase.</li>
              <li><strong>🎯 Exact Score:</strong> You must reach exactly {targetScore} points to win. If your roll exceeds the target, your score stays the same.</li>
              <li><strong>⚠️ Penalty:</strong> Rolling a 1 gives you a -5 point penalty.</li>
              <li><strong>🍀 Lucky Bonus:</strong> When rolling a 1, there is a 50% chance to get a +5 point lucky bonus which cancels out the penalty.</li>
            </ul>

            <div className="rules-actions">
              <button className="reset-btn" onClick={() => setShowRules(false)}>
                BACK
              </button>
              <button className="start-btn" onClick={acceptRulesAndStart}>
                ACCEPT & PLAY
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app fade-in-up">
      <div className="game-board">

        {/* HEADER */}
        <header className="game-header">
          <div className="logo-section">
            <img src="/logo.png" alt="Dice Logo" className="custom-logo" />
            <div className="title-section">
              <h1>DICE BATTLE</h1>
              <p>Roll. Score. Win.</p>
            </div>
          </div>
          <div className="target-score-badge">
            Race to exactly {targetScore}
          </div>
        </header>

        {/* PLAYERS */}
        <div className="players">
          {playerScores.map((score, index) => {
            const playerNum = index + 1;
            const isActive = currentPlayer === playerNum && !winner;
            
            return (
              <div 
                key={playerNum} 
                className={`player-card ${getCardColorClass(index)} ${isActive ? "active" : ""}`}
              >
                <div className={`player-avatar ${getAvatarColorClass(index)}`}>
                  P{playerNum}
                </div>

                <div className="player-details">
                  <span>PLAYER {playerNum}</span>
                  <strong>{score}</strong>
                  <div className="player-status-icons">
                    {playerShields[index] && <span className="shield-icon" title="Shield Active">🛡️</span>}
                    {playerStreaks[index] === 1 && <span className="streak-icon" title="Streak 1/2">🔥</span>}
                  </div>
                </div>
                {isActive && <div className="active-dot"></div>}
              </div>
            );
          })}
        </div>

        {/* MODALS AND POPUPS */}
        {popupMessage && (
          <div className={`popup-message ${popupMessage.type}`}>
            {popupMessage.text}
          </div>
        )}

        {activeEvent?.type === 'select_target' && (
          <div className="modal-overlay">
            <div className="modal-content">
              <h2>{activeEvent.action === 'attack' ? '⚔️ ATTACK!' : '🔄 SWAP SCORES!'}</h2>
              <p>Select a player to {activeEvent.action}:</p>
              <div className="target-selection">
                {playerScores.map((_, index) => {
                  const targetNum = index + 1;
                  if (targetNum === activeEvent.source) return null; // Can't target self
                  return (
                    <button key={targetNum} className="target-btn" onClick={() => handleTargetSelect(targetNum)}>
                      Player {targetNum}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* WINNER OVERLAY */}
        {winner && (
          <div className="win-overlay">
            <div className="win-content">
              <div className="win-trophy">🏆</div>
              <h1>{winner} WINS!</h1>
              <p>What an exciting victory!</p>
              <button className="play-again-btn" onClick={resetGame}>
                 PLAY AGAIN
              </button>
            </div>
            <div className="confetti-container">
               {Array.from({ length: 50 }).map((_, i) => (
                 <div 
                   key={i} 
                   className="confetti"
                   style={{
                     left: `${Math.random() * 100}%`,
                     animationDuration: `${Math.random() * 3 + 2}s`,
                     animationDelay: `${Math.random() * 2}s`
                   }}
                 ></div>
               ))}
            </div>
          </div>
        )}

        {/* MAIN SPLIT */}
        <div className="main-layout">
          
          {/* LEFT - DICE */}
          <div className="dice-panel">
            <div className="result-locked-tag">
              {rolling ? "ROLLING..." : "RESULT LOCKED"}
            </div>
            
            <div className="dice-stage">
              <div className={`dice-scene ${rolling ? "rolling" : ""}`}>
                <div className="dice-tilt">
                  <div className={`dice-cube show-${dice}`}>
                    <div className="dice-face front">
                      <span className="dot center"></span>
                    </div>
                    <div className="dice-face back">
                      <span className="dot top-left"></span>
                      <span className="dot top-right"></span>
                      <span className="dot middle-left"></span>
                      <span className="dot middle-right"></span>
                      <span className="dot bottom-left"></span>
                      <span className="dot bottom-right"></span>
                    </div>
                    <div className="dice-face right">
                      <span className="dot top-left"></span>
                      <span className="dot bottom-right"></span>
                    </div>
                    <div className="dice-face left">
                      <span className="dot top-left"></span>
                      <span className="dot top-right"></span>
                      <span className="dot center"></span>
                      <span className="dot bottom-left"></span>
                      <span className="dot bottom-right"></span>
                    </div>
                    <div className="dice-face top">
                      <span className="dot top-left"></span>
                      <span className="dot center"></span>
                      <span className="dot bottom-right"></span>
                    </div>
                    <div className="dice-face bottom">
                      <span className="dot top-left"></span>
                      <span className="dot top-right"></span>
                      <span className="dot bottom-left"></span>
                      <span className="dot bottom-right"></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rolled-indicator">
              <div className="rolled-text">
                <span>ROLLED</span>
                <strong>{dice}</strong>
              </div>
              <div className="mini-dice-icon">🎲</div>
            </div>
          </div>

          {/* RIGHT - CONTROLS & HISTORY */}
          <div className="controls-panel">
            
            <div className="turn-indicator">
              <div className="turn-icon">👤</div>
              <h2>{winner ? `🏆 ${winner} WINS!` : `PLAYER ${currentPlayer}'S TURN`}</h2>
            </div>

            <div className="rules-text">
              First to exactly {targetScore} wins.
            </div>

            {activeEvent?.type === 'challenge' && (
               <div className="challenge-banner">
                 🎯 ACTIVE CHALLENGE: Roll an Even Number! (+5 if pass, -3 if fail)
               </div>
            )}

            <div className="action-buttons">
              <button className="roll-btn" onClick={rollDice} disabled={rolling || winner}>
                 🎲 ROLL DICE
              </button>
              <button className="reset-btn" onClick={resetGame}>
                 ↻ RESET
              </button>
            </div>
            
            <button className="setup-back-btn" onClick={backToSetup}>
               ⚙️ SETUP
            </button>

            <div className="history-panel">
               <div className="history-title">ROLL HISTORY</div>
               <div className="history-list">
                  {rollHistory.map((item, index) => (
                    <div key={index} className="history-item">{item}</div>
                  ))}
               </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default App;