
import {useState} from 'react'
import {useNavigate,Link} from 'react-router-dom'

export default function Login(){

const [userInput,setUserInput]=useState('')
const [password,setPassword]=useState('')
const [error,setError]=useState('')
const navigate=useNavigate()

const handleLogin=()=>{

const users=JSON.parse(localStorage.getItem('users')||'[]')

const user=users.find(u=>
(u.username===userInput || u.email===userInput) && u.password===password
)

if(user){
localStorage.setItem('currentUser',user.username)
navigate('/dashboard')
}else{
setError('Invalid username/email or password')
}

}

return(
<div style={{textAlign:'center',marginTop:'100px'}}>

<h2>Login</h2>

<input placeholder="Username or Email" onChange={e=>setUserInput(e.target.value)}/><br/><br/>
<input type="password" placeholder="Password" onChange={e=>setPassword(e.target.value)}/><br/><br/>

<button onClick={handleLogin}>Login</button>

{error && <p style={{color:'red'}}>{error}</p>}

<p>New user? <Link to="/signup">Sign up</Link></p>

</div>
)
}
