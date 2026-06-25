import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditModeSelector } from '@/pages/Create';

describe('EditModeSelector', () => {
  it('renders all 5 edit mode buttons', () => {
    render(<EditModeSelector value="img2img" onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Style Ref' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edges' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Depth' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pose' })).toBeInTheDocument();
  });

  it('shows description for the currently selected mode', () => {
    render(<EditModeSelector value="ipadapter" onChange={vi.fn()} />);
    expect(screen.getByText(/IP-Adapter/i)).toBeInTheDocument();
  });

  it('calls onChange with the correct mode when a button is clicked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EditModeSelector value="img2img" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Style Ref' }));
    expect(onChange).toHaveBeenCalledWith('ipadapter');
  });

  it('calls onChange with controlnet-canny when Edges is clicked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EditModeSelector value="img2img" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Edges' }));
    expect(onChange).toHaveBeenCalledWith('controlnet-canny');
  });

  it('calls onChange with controlnet-depth when Depth is clicked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EditModeSelector value="img2img" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Depth' }));
    expect(onChange).toHaveBeenCalledWith('controlnet-depth');
  });

  it('calls onChange with controlnet-pose when Pose is clicked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EditModeSelector value="img2img" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Pose' }));
    expect(onChange).toHaveBeenCalledWith('controlnet-pose');
  });

  it('active button has gradient accent class, inactive has ink-850 bg', () => {
    render(<EditModeSelector value="controlnet-depth" onChange={vi.fn()} />);
    const depthBtn = screen.getByRole('button', { name: 'Depth' });
    // Active: gradient accent — emerald for depth
    expect(depthBtn.className).toContain('bg-gradient-to-b');
    expect(depthBtn.className).toContain('emerald');
    // Inactive buttons should NOT have bg-gradient-to-b
    const edgesBtn = screen.getByRole('button', { name: 'Edges' });
    expect(edgesBtn.className).not.toContain('emerald');
    expect(edgesBtn.className).toContain('bg-ink-850');
  });
});
