import { useAppSelector } from '../store/hooks'

export function User() {
  const user = useAppSelector((state) => state.auth.user)

  return (
    <div>
      <h2>User page</h2>
      <p>This section shows user details and permissions.</p>
      <div className="status-card">
        <strong>User</strong>
        <p>{user?.email?.split('@')[0]}</p>
        <p>{user?.email}</p>
      </div>
      <div className="status-card">
        <strong>Permissions</strong>
        <ul>
          {user?.permissions.map((permission) => (
            <li key={permission}>{permission}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
