
import FloatingBackground from "../components/FloatingBackground";
import {useNavigate} from "react-router-dom";

export default function Home(){

  const navigate = useNavigate();

  return(
    <div style={{
      height:"100vh",
      background:"#0f172a",
      color:"white",
      position:"relative",
      overflow:"hidden"
    }}>

      <FloatingBackground/>

      <div style={{
        position:"absolute",
        top:"50%",
        left:"50%",
        transform:"translate(-50%,-50%)",
        textAlign:"center"
      }}>

        <img src="/logo.png" width="120" style={{marginBottom:"10px"}}/>

        <h1 style={{fontSize:"60px",letterSpacing:"3px"}}>
          MindMate
        </h1>

        <p>Your AI Powered Mental Health Companion</p>

        <button
          style={{
            marginTop:"20px",
            padding:"12px 30px",
            fontSize:"16px",
            cursor:"pointer"
          }}
          onClick={()=>navigate("/login")}
        >
          Get Started
        </button>

      </div>

    </div>
  )
}
