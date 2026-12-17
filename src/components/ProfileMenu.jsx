
import {useNavigate} from 'react-router-dom'

export default function ProfileMenu(){

const navigate=useNavigate()
const user=localStorage.getItem('currentUser')

const logout=()=>{
localStorage.removeItem('currentUser')
navigate('/')
}

return(
<div style={{position:'absolute',right:'20px',top:'20px'}}>

<details>
<summary style={{cursor:'pointer',fontSize:'22px'}}>⋮</summary>

<div style={{background:'#eee',padding:'10px',width:'160px'}}>
<p><b>User:</b> {user}</p>
<button onClick={logout}>Logout</button>
</div>

</details>

</div>
)
}
