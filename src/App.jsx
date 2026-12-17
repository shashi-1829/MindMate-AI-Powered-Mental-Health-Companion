
import {BrowserRouter as Router,Routes,Route} from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ChatDashboard from './pages/ChatDashboard'
import Mood from './pages/Mood'
import InsightsDashboard from './pages/InsightsDashboard'

export default function App(){
return(
<Router>
<Routes>
<Route path="/" element={<Home/>}/>
<Route path="/login" element={<Login/>}/>
<Route path="/signup" element={<Signup/>}/>
<Route path="/dashboard" element={<ChatDashboard/>}/>
<Route path="/mood" element={<Mood/>}/>
<Route path="/insights" element={<InsightsDashboard/>}/>
</Routes>
</Router>
)
}
