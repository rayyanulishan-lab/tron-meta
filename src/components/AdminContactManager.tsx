import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Mail, MessageSquare, Save } from 'lucide-react';

const AdminContactManager = () => {
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const loadContactInfo = async () => {
    try {
      const { data, error } = await supabase
        .from('contact_info')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (error) {
        console.error('Error loading contact info:', error);
        toast({
          title: "Error",
          description: "Failed to load contact information",
          variant: "destructive"
        });
        return;
      }

      if (data) {
        setEmail(data.email);
        setWhatsappNumber(data.whatsapp_number);
      }
    } catch (error) {
      console.error('Error loading contact info:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveContactInfo = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('contact_info')
        .upsert({
          id: 1,
          email: email.trim(),
          whatsapp_number: whatsappNumber.trim()
        });

      if (error) {
        console.error('Error saving contact info:', error);
        toast({
          title: "Error",
          description: "Failed to save contact information",
          variant: "destructive"
        });
        return;
      }

      toast({
        title: "Success",
        description: "Contact information updated successfully"
      });
    } catch (error) {
      console.error('Error saving contact info:', error);
      toast({
        title: "Error",
        description: "Failed to save contact information",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    loadContactInfo();
  }, []);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Contact Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          Contact Information Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="email" className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            Support Email
          </Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="support@example.com"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="whatsapp" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            WhatsApp Number
          </Label>
          <Input
            id="whatsapp"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="+1 (555) 123-4567"
          />
          <p className="text-sm text-muted-foreground">
            Include country code (e.g., +1 for US, +44 for UK)
          </p>
        </div>

        <Button 
          onClick={saveContactInfo} 
          disabled={saving || !email.trim() || !whatsappNumber.trim()}
          className="w-full"
        >
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Saving...' : 'Save Contact Information'}
        </Button>

        <div className="text-sm text-muted-foreground space-y-2">
          <p>📧 Current email: {email}</p>
          <p>📱 Current WhatsApp: {whatsappNumber}</p>
          <p className="text-primary">Changes will update automatically across the entire application.</p>
        </div>
      </CardContent>
    </Card>
  );
};

export default AdminContactManager;