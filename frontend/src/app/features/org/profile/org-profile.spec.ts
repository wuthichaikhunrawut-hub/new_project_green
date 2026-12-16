import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrgProfileComponent } from './org-profile';
import { UploadService } from '../../../core/services/upload.service';
import { ToastService } from '../../../core/services/toast.service';
import { OrgService } from '../../../core/services/org.service';
import { AuthService } from '../../../core/services/auth.service';
import { UsersService } from '../../../core/services/users.service';
import { OrgBranchesService } from '../../../core/services/org-branches.service';

describe('OrgProfileComponent — certification_type/renewal_count conditional validation', () => {
  let component: OrgProfileComponent;
  let fixture: ComponentFixture<OrgProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrgProfileComponent],
      providers: [
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: OrgService, useValue: {} },
        { provide: AuthService, useValue: { getUser: vi.fn(() => null), getOrganizationId: vi.fn(() => null) } },
        { provide: UsersService, useValue: {} },
        { provide: OrgBranchesService, useValue: {} },
        { provide: UploadService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrgProfileComponent);
    component = fixture.componentInstance;
    component.initForms(); // build orgForm/userForm without running the full ngOnInit data load
  });

  it('renewal_count is not required when certification_type is unset', () => {
    expect(component.orgForm.get('renewal_count')?.valid).toBe(true);
  });

  it('renewal_count becomes required when certification_type is set to RENEWAL', () => {
    component.orgForm.get('certification_type')?.setValue('RENEWAL');
    expect(component.orgForm.get('renewal_count')?.hasError('required')).toBe(true);

    component.orgForm.get('renewal_count')?.setValue(2);
    expect(component.orgForm.get('renewal_count')?.valid).toBe(true);
  });

  it('switching to UPGRADE clears renewal_count and drops its required validator', () => {
    component.orgForm.get('certification_type')?.setValue('RENEWAL');
    component.orgForm.get('renewal_count')?.setValue(2);

    component.orgForm.get('certification_type')?.setValue('UPGRADE');

    expect(component.orgForm.get('renewal_count')?.value).toBeNull();
    expect(component.orgForm.get('renewal_count')?.valid).toBe(true);
  });

  it('rejects a negative renewal_count while RENEWAL is selected', () => {
    component.orgForm.get('certification_type')?.setValue('RENEWAL');
    component.orgForm.get('renewal_count')?.setValue(-1);
    expect(component.orgForm.get('renewal_count')?.hasError('min')).toBe(true);
  });
});
