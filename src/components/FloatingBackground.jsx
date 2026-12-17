
import "./floating.css";

const items = [
  "AI","Mind","Chat","Help","🧠","💬","❤️","🌿","Calm","Support","Talk","Emotion"
];

export default function FloatingBackground(){
  return (
    <div className="floating-container">
      {items.map((item,index)=>(
        <span
          key={index}
          className="floating-item"
          style={{
            left: `${Math.random()*100}%`,
            animationDuration: `${10+Math.random()*20}s`,
            fontSize: `${18+Math.random()*25}px`
          }}
        >
          {item}
        </span>
      ))}
    </div>
  )
}
