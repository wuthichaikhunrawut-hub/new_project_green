import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { OrgProfileComponent } from './org-profile';
import { UploadService } from '../../../core/services/upload.service';
import { ToastService } from '../../../core/services/toast.service';
import { OrgService } from '../../../core/services/org.service';
import { AuthService } from '../../../core/services/auth.service';
import { UsersService } from '../../../core/services/users.service';

describe('OrgProfileComponent — certification_type/renewal_count conditional validation', () => {
  let component: OrgProfileComponent;
  let fixture: ComponentFixture<OrgProfileComponent>;
  // Mirrors Category7Scoring.minActivitiesRequired: renewal_count 0 -> 3, anything else -> 4.
  const orgService = {
    getCategory7ActivityRequirement: vi.fn((renewalCount: number | null) =>
      of({ activity_min_required: renewalCount === 0 ? 3 : 4 }),
    ),
  };

  const orgAdminUser = { id: 1, role: 'ORG_ADMIN' } as any;

  beforeEach(async () => {
    orgService.getCategory7ActivityRequirement.mockClear();

    await TestBed.configureTestingModule({
      imports: [OrgProfileComponent],
      providers: [
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: OrgService, useValue: orgService },
        { provide: AuthService, useValue: { getUser: vi.fn(() => orgAdminUser), getOrganizationId: vi.fn(() => 1) } },
        { provide: UsersService, useValue: {} },
        { provide: UploadService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrgProfileComponent);
    component = fixture.componentInstance;
    component.currentUser = orgAdminUser;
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

  it('the dropdown options are 0-indexed: "ครั้งที่ 1" maps to renewal_count 0', () => {
    expect(component.renewalCountOptions[0]).toEqual({
      value: 0,
      label: 'ครั้งที่ 1 (เคยได้รับรองมาแล้ว 1 ครั้ง)',
    });
    expect(component.renewalCountOptions.map((o) => o.value)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it.each(([0, 1, 2, 3, 4, 5] as const).map((v) => [v, v === 0 ? 3 : 4] as const))(
    'selecting renewal_count=%i fetches activity_min_required=%i from the backend (never hardcoded)',
    (renewalCount, expectedMin) => {
      component.orgForm.get('certification_type')?.setValue('RENEWAL');
      component.orgForm.get('renewal_count')?.setValue(renewalCount);

      expect(orgService.getCategory7ActivityRequirement).toHaveBeenCalledWith(renewalCount);
      expect(component.category7MinRequired).toBe(expectedMin);
    },
  );

  it('clearing renewal_count (switch to UPGRADE) clears the fetched min-required hint', () => {
    component.orgForm.get('certification_type')?.setValue('RENEWAL');
    component.orgForm.get('renewal_count')?.setValue(1);
    expect(component.category7MinRequired).toBe(4);

    component.orgForm.get('certification_type')?.setValue('UPGRADE');
    expect(component.category7MinRequired).toBeNull();
  });

  it.each(['EXECUTIVE', 'EMPLOYEE'] as const)(
    'does not call getCategory7ActivityRequirement when currentUser role is %s',
    (role) => {
      component.currentUser = { id: 2, role } as any;
      component.orgForm.get('certification_type')?.setValue('RENEWAL');
      component.orgForm.get('renewal_count')?.setValue(1);

      expect(orgService.getCategory7ActivityRequirement).not.toHaveBeenCalled();
      expect(component.category7MinRequired).toBeNull();
    },
  );
});
