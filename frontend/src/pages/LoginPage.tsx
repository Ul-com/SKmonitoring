import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TechFrame } from '@/components/ui/tech-frame';
import { authApi } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import { connectSocket } from '@/services/socket';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const { data } = await authApi.login(email, password);
      // Кладём токен в стор до вызова /auth/me — иначе request-интерцептор
      // ещё не знает про него и уходит без заголовка Authorization.
      useAuthStore.setState({ accessToken: data.accessToken });
      const { data: profile } = await authApi.me();
      setSession(profile, data.accessToken);
      connectSocket(data.accessToken);
      navigate('/', { replace: true });
    } catch {
      setError('Неверный email или пароль');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background bg-blueprint px-4">
      <TechFrame className="w-full max-w-sm">
        <Card className="w-full">
          <CardHeader className="items-center text-center">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full border border-primary/40 bg-primary/10">
              <Radio className="h-6 w-6 text-primary" />
            </div>
            <div className="font-mono text-base font-semibold tracking-widest text-foreground">SKMONITORING</div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              Авторизация оператора
            </div>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password" className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Пароль
                </Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error && <p className="font-mono text-xs text-destructive">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="mt-2 font-mono text-xs uppercase tracking-wider">
                {isSubmitting ? 'Вход...' : 'Войти в систему'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </TechFrame>
    </div>
  );
}
