import { useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button, Card, EmptyState } from '@/components/ui';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <Card className="p-10">
      <EmptyState
        icon={<Compass size={28} strokeWidth={1.6} aria-hidden="true" />}
        title="Página não encontrada"
        description="O endereço acessado não existe neste aplicativo."
        action={
          <Button variant="primary" onClick={() => navigate('/')}>
            Voltar ao dashboard
          </Button>
        }
      />
    </Card>
  );
}
