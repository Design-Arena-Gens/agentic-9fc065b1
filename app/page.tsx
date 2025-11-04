'use client'

import { useEffect, useRef, useState } from 'react'

interface Entity {
  x: number
  y: number
  width: number
  height: number
}

interface Monster extends Entity {
  vx: number
  vy: number
  chaseSpeed: number
  patrolSpeed: number
  detecting: boolean
  detectionRange: number
}

interface VentSection {
  x: number
  y: number
  width: number
  height: number
  type: 'horizontal' | 'vertical' | 'junction'
}

export default function VentHorrorGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameover' | 'won'>('menu')
  const [score, setScore] = useState(0)
  const gameLoopRef = useRef<number>()

  const playerRef = useRef<Entity>({
    x: 50,
    y: 300,
    width: 20,
    height: 20,
  })

  const keysRef = useRef<Set<string>>(new Set())
  const monstersRef = useRef<Monster[]>([])
  const ventSectionsRef = useRef<VentSection[]>([])
  const exitRef = useRef<Entity>({ x: 1150, y: 300, width: 30, height: 30 })
  const lightsRef = useRef<Array<{ x: number; y: number; flicker: number }>>([])
  const timeRef = useRef(0)
  const flashlightRef = useRef({ on: false, battery: 100 })

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase())
      if (e.key.toLowerCase() === 'f') {
        flashlightRef.current.on = !flashlightRef.current.on
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase())
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  const initGame = () => {
    playerRef.current = { x: 50, y: 300, width: 20, height: 20 }
    flashlightRef.current = { on: false, battery: 100 }
    timeRef.current = 0

    // Create vent layout
    ventSectionsRef.current = [
      { x: 0, y: 280, width: 400, height: 60, type: 'horizontal' },
      { x: 380, y: 100, width: 60, height: 240, type: 'vertical' },
      { x: 400, y: 100, width: 400, height: 60, type: 'horizontal' },
      { x: 780, y: 100, width: 60, height: 240, type: 'vertical' },
      { x: 800, y: 280, width: 400, height: 60, type: 'horizontal' },
      { x: 400, y: 280, width: 60, height: 200, type: 'vertical' },
      { x: 400, y: 460, width: 400, height: 60, type: 'horizontal' },
    ]

    // Spawn monsters
    monstersRef.current = [
      {
        x: 400,
        y: 120,
        width: 25,
        height: 25,
        vx: 1,
        vy: 0,
        chaseSpeed: 2.5,
        patrolSpeed: 1,
        detecting: false,
        detectionRange: 150,
      },
      {
        x: 600,
        y: 480,
        width: 25,
        height: 25,
        vx: -1,
        vy: 0,
        chaseSpeed: 2.5,
        patrolSpeed: 1,
        detecting: false,
        detectionRange: 150,
      },
      {
        x: 1000,
        y: 300,
        width: 25,
        height: 25,
        vx: 0,
        vy: 1,
        chaseSpeed: 2.5,
        patrolSpeed: 1,
        detecting: false,
        detectionRange: 150,
      },
    ]

    // Flickering lights
    lightsRef.current = [
      { x: 200, y: 300, flicker: 0 },
      { x: 420, y: 200, flicker: 0 },
      { x: 650, y: 130, flicker: 0 },
      { x: 420, y: 400, flicker: 0 },
      { x: 600, y: 490, flicker: 0 },
      { x: 950, y: 310, flicker: 0 },
    ]

    setScore(0)
    setGameState('playing')
  }

  useEffect(() => {
    if (gameState !== 'playing') return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const gameLoop = () => {
      const player = playerRef.current
      const monsters = monstersRef.current
      const vents = ventSectionsRef.current
      const exit = exitRef.current
      const lights = lightsRef.current
      const flashlight = flashlightRef.current

      timeRef.current += 1

      // Player movement
      const speed = 3
      let newX = player.x
      let newY = player.y

      if (keysRef.current.has('w') || keysRef.current.has('arrowup')) newY -= speed
      if (keysRef.current.has('s') || keysRef.current.has('arrowdown')) newY += speed
      if (keysRef.current.has('a') || keysRef.current.has('arrowleft')) newX -= speed
      if (keysRef.current.has('d') || keysRef.current.has('arrowright')) newX += speed

      // Check if player is in vent
      const inVent = vents.some(vent =>
        newX >= vent.x && newX + player.width <= vent.x + vent.width &&
        newY >= vent.y && newY + player.height <= vent.y + vent.height
      )

      if (inVent) {
        player.x = Math.max(0, Math.min(canvas.width - player.width, newX))
        player.y = Math.max(0, Math.min(canvas.height - player.height, newY))
      }

      // Flashlight battery drain
      if (flashlight.on) {
        flashlight.battery = Math.max(0, flashlight.battery - 0.05)
        if (flashlight.battery <= 0) flashlight.on = false
      }

      // Update monsters
      monsters.forEach((monster, idx) => {
        const dx = player.x - monster.x
        const dy = player.y - monster.y
        const distance = Math.sqrt(dx * dx + dy * dy)

        // Detection
        if (distance < monster.detectionRange) {
          monster.detecting = true
          const angle = Math.atan2(dy, dx)
          monster.vx = Math.cos(angle) * monster.chaseSpeed
          monster.vy = Math.sin(angle) * monster.chaseSpeed
        } else {
          monster.detecting = false

          // Patrol behavior
          const newMonsterX = monster.x + monster.vx
          const newMonsterY = monster.y + monster.vy

          const monsterInVent = vents.some(vent =>
            newMonsterX >= vent.x && newMonsterX + monster.width <= vent.x + vent.width &&
            newMonsterY >= vent.y && newMonsterY + monster.height <= vent.y + vent.height
          )

          if (!monsterInVent) {
            // Reverse direction
            if (Math.abs(monster.vx) > 0) monster.vx *= -1
            if (Math.abs(monster.vy) > 0) monster.vy *= -1
          }

          const mag = Math.sqrt(monster.vx * monster.vx + monster.vy * monster.vy)
          if (mag > 0) {
            monster.vx = (monster.vx / mag) * monster.patrolSpeed
            monster.vy = (monster.vy / mag) * monster.patrolSpeed
          }
        }

        const testX = monster.x + monster.vx
        const testY = monster.y + monster.vy

        const canMove = vents.some(vent =>
          testX >= vent.x && testX + monster.width <= vent.x + vent.width &&
          testY >= vent.y && testY + monster.height <= vent.y + vent.height
        )

        if (canMove) {
          monster.x = testX
          monster.y = testY
        } else {
          monster.vx *= -1
          monster.vy *= -1
        }

        // Collision with player
        if (
          player.x < monster.x + monster.width &&
          player.x + player.width > monster.x &&
          player.y < monster.y + monster.height &&
          player.y + player.height > monster.y
        ) {
          setGameState('gameover')
        }
      })

      // Check win condition
      if (
        player.x < exit.x + exit.width &&
        player.x + player.width > exit.x &&
        player.y < exit.y + exit.height &&
        player.y + player.height > exit.y
      ) {
        setGameState('won')
        setScore(Math.floor(timeRef.current / 10))
      }

      // Render
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // Draw vents
      ctx.fillStyle = '#1a1a1a'
      vents.forEach(vent => {
        ctx.fillRect(vent.x, vent.y, vent.width, vent.height)
      })

      // Vent edges
      ctx.strokeStyle = '#333'
      ctx.lineWidth = 2
      vents.forEach(vent => {
        ctx.strokeRect(vent.x, vent.y, vent.width, vent.height)
      })

      // Flickering lights
      lights.forEach(light => {
        light.flicker = Math.sin(timeRef.current * 0.1 + light.x) * 0.5 + 0.5
        const brightness = 0.3 + light.flicker * 0.4
        const gradient = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, 100)
        gradient.addColorStop(0, `rgba(255, 200, 100, ${brightness * 0.3})`)
        gradient.addColorStop(1, 'rgba(255, 200, 100, 0)')
        ctx.fillStyle = gradient
        ctx.fillRect(light.x - 100, light.y - 100, 200, 200)
      })

      // Flashlight
      if (flashlight.on && flashlight.battery > 0) {
        const gradient = ctx.createRadialGradient(
          player.x + player.width / 2,
          player.y + player.height / 2,
          0,
          player.x + player.width / 2,
          player.y + player.height / 2,
          120
        )
        gradient.addColorStop(0, 'rgba(255, 255, 200, 0.4)')
        gradient.addColorStop(1, 'rgba(255, 255, 200, 0)')
        ctx.fillStyle = gradient
        ctx.fillRect(player.x - 100, player.y - 100, 240, 240)
      }

      // Draw exit
      ctx.fillStyle = '#00ff00'
      ctx.fillRect(exit.x, exit.y, exit.width, exit.height)
      ctx.fillStyle = '#00aa00'
      ctx.font = '12px monospace'
      ctx.fillText('EXIT', exit.x + 2, exit.y + 20)

      // Draw monsters
      monsters.forEach(monster => {
        if (monster.detecting) {
          // Alert glow
          const gradient = ctx.createRadialGradient(
            monster.x + monster.width / 2,
            monster.y + monster.height / 2,
            0,
            monster.x + monster.width / 2,
            monster.y + monster.height / 2,
            monster.detectionRange
          )
          gradient.addColorStop(0, 'rgba(255, 0, 0, 0.3)')
          gradient.addColorStop(1, 'rgba(255, 0, 0, 0)')
          ctx.fillStyle = gradient
          ctx.fillRect(
            monster.x - monster.detectionRange,
            monster.y - monster.detectionRange,
            monster.detectionRange * 2,
            monster.detectionRange * 2
          )
        }

        ctx.fillStyle = monster.detecting ? '#ff0000' : '#aa0000'
        ctx.fillRect(monster.x, monster.y, monster.width, monster.height)

        // Monster eyes
        ctx.fillStyle = monster.detecting ? '#ffff00' : '#ff4444'
        ctx.fillRect(monster.x + 5, monster.y + 5, 5, 5)
        ctx.fillRect(monster.x + 15, monster.y + 5, 5, 5)
      })

      // Draw player
      ctx.fillStyle = '#00aaff'
      ctx.fillRect(player.x, player.y, player.width, player.height)

      // UI
      ctx.fillStyle = '#ffffff'
      ctx.font = '16px monospace'
      ctx.fillText(`Time: ${Math.floor(timeRef.current / 60)}s`, 10, 30)
      ctx.fillText(`Battery: ${Math.floor(flashlight.battery)}%`, 10, 55)
      ctx.fillText(`[F] Flashlight: ${flashlight.on ? 'ON' : 'OFF'}`, 10, 80)

      // Controls hint
      ctx.fillStyle = '#888888'
      ctx.font = '12px monospace'
      ctx.fillText('WASD/Arrows: Move | F: Toggle Flashlight', 10, canvas.height - 10)

      gameLoopRef.current = requestAnimationFrame(gameLoop)
    }

    gameLoop()

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current)
      }
    }
  }, [gameState])

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#000',
      fontFamily: 'monospace',
    }}>
      {gameState === 'menu' && (
        <div style={{
          textAlign: 'center',
          color: '#fff',
          padding: '40px',
          backgroundColor: '#1a1a1a',
          borderRadius: '10px',
          border: '2px solid #333',
        }}>
          <h1 style={{ color: '#ff0000', fontSize: '48px', margin: '0 0 20px 0' }}>
            VENT HORROR
          </h1>
          <p style={{ fontSize: '18px', marginBottom: '30px', color: '#aaa' }}>
            Navigate the dark ventilation system.<br/>
            Avoid the monsters prowling in the darkness.<br/>
            Find the exit before they find you.
          </p>
          <button
            onClick={initGame}
            style={{
              fontSize: '24px',
              padding: '15px 40px',
              backgroundColor: '#ff0000',
              color: '#fff',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontFamily: 'monospace',
            }}
          >
            START GAME
          </button>
          <div style={{ marginTop: '30px', fontSize: '14px', color: '#666' }}>
            <p>WASD or Arrow Keys to move</p>
            <p>F to toggle flashlight</p>
          </div>
        </div>
      )}

      {gameState === 'gameover' && (
        <div style={{
          textAlign: 'center',
          color: '#fff',
          padding: '40px',
          backgroundColor: '#1a1a1a',
          borderRadius: '10px',
          border: '2px solid #ff0000',
        }}>
          <h1 style={{ color: '#ff0000', fontSize: '48px', margin: '0 0 20px 0' }}>
            YOU DIED
          </h1>
          <p style={{ fontSize: '18px', marginBottom: '30px', color: '#aaa' }}>
            The creature caught you in the vents...
          </p>
          <button
            onClick={initGame}
            style={{
              fontSize: '24px',
              padding: '15px 40px',
              backgroundColor: '#ff0000',
              color: '#fff',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontFamily: 'monospace',
              marginRight: '10px',
            }}
          >
            TRY AGAIN
          </button>
          <button
            onClick={() => setGameState('menu')}
            style={{
              fontSize: '24px',
              padding: '15px 40px',
              backgroundColor: '#333',
              color: '#fff',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontFamily: 'monospace',
            }}
          >
            MENU
          </button>
        </div>
      )}

      {gameState === 'won' && (
        <div style={{
          textAlign: 'center',
          color: '#fff',
          padding: '40px',
          backgroundColor: '#1a1a1a',
          borderRadius: '10px',
          border: '2px solid #00ff00',
        }}>
          <h1 style={{ color: '#00ff00', fontSize: '48px', margin: '0 0 20px 0' }}>
            YOU ESCAPED!
          </h1>
          <p style={{ fontSize: '18px', marginBottom: '30px', color: '#aaa' }}>
            You survived the ventilation system.<br/>
            Score: {score} points
          </p>
          <button
            onClick={initGame}
            style={{
              fontSize: '24px',
              padding: '15px 40px',
              backgroundColor: '#00ff00',
              color: '#000',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontFamily: 'monospace',
              marginRight: '10px',
            }}
          >
            PLAY AGAIN
          </button>
          <button
            onClick={() => setGameState('menu')}
            style={{
              fontSize: '24px',
              padding: '15px 40px',
              backgroundColor: '#333',
              color: '#fff',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              fontFamily: 'monospace',
            }}
          >
            MENU
          </button>
        </div>
      )}

      <canvas
        ref={canvasRef}
        width={1200}
        height={600}
        style={{
          display: gameState === 'playing' ? 'block' : 'none',
          border: '2px solid #333',
          backgroundColor: '#000',
        }}
      />
    </div>
  )
}
